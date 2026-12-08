from dataclasses import dataclass
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError
from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import ROLE_KEYWORDS
from app.db.session import get_db
from app.models.models import Candidate, Job, MatchResult, User
from app.schemas.extraction import JobExtraction, ResumeExtraction
from app.schemas.match import (
    DiscoveredJobMatch,
    DiscoverMatchesResponse,
    MatchRequest,
    MatchResponse,
    ResumeRef,
    SuggestedResume,
    TierBucket,
)
from app.services.matching import TIER_ORDER, score_pair

router = APIRouter()

SUGGESTION_MIN_DELTA = 0.05
LOW_TIER = "Low Match"


@router.post("/matches", response_model=MatchResponse)
async def create_match(
    payload: MatchRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    candidate = await db.scalar(
        select(Candidate).where(
            Candidate.id == payload.candidate_id, Candidate.user_id == current_user.id
        )
    )
    if not candidate:
        raise HTTPException(404, "Resume not found")

    job = await db.get(Job, payload.job_id)
    if not job or (job.owner_id and job.owner_id != current_user.id):
        raise HTTPException(404, "Job not found")

    try:
        resume = ResumeExtraction.model_validate(candidate.parsed_skills)
        requirements = JobExtraction.model_validate(job.parsed_requirements)
    except ValidationError:
        raise HTTPException(422, "Stored resume or job data is invalid. Please re-upload it.")

    if not requirements.required_skills:
        raise HTTPException(422, "This job has no skill requirements to match against.")
    if candidate.embedding is None or job.embedding is None:
        raise HTTPException(422, "This resume or job is missing its embedding. Please re-upload it.")

    scored = score_pair(
        resume.skills, resume.experience_years, candidate.embedding,
        requirements.required_skills, requirements.experience_years_required, job.embedding,
        job_title=job.title,
    )

    # One stored row per (resume, job): replace instead of piling up duplicates.
    await db.execute(
        delete(MatchResult).where(
            MatchResult.candidate_id == candidate.id, MatchResult.job_id == job.id
        )
    )
    match = MatchResult(
        candidate_id=candidate.id,
        job_id=job.id,
        weighted_score=scored["weighted_score"],
        similarity_score=scored["similarity_score"],
        final_score=scored["final_score"],
        strong_matches=scored["strong_matches"],
    )
    db.add(match)
    await db.commit()
    await db.refresh(match)

    return MatchResponse(
        id=match.id,
        weighted_score=match.weighted_score,
        similarity_score=match.similarity_score,
        final_score=match.final_score,
        strong_matches=match.strong_matches,
    )


# ---------- discovery ----------
@dataclass(frozen=True)
class _Resume:
    id: str
    name: str
    skills: list[str]
    years: float
    embedding: object  # numpy array from pgvector


def _to_resume(row) -> _Resume | None:
    if row.embedding is None:
        return None
    try:
        parsed = ResumeExtraction.model_validate(row.parsed_skills)
    except ValidationError:
        return None
    return _Resume(row.id, row.name or "Resume", parsed.skills, parsed.experience_years, row.embedding)


def _like_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _role_title_filter(roles: list[str]):
    patterns = [
        Job.title.ilike(f"%{_like_escape(kw)}%", escape="\\")
        for role in roles
        for kw in (ROLE_KEYWORDS.get(role) or (role.lower(),))
    ]
    return or_(*patterns)


def _suggestion(chosen_scored: dict, others: list) -> SuggestedResume | None:
    if not others:
        return None
    alt, alt_scored = max(others, key=lambda x: x[1]["final_score"])
    delta = alt_scored["final_score"] - chosen_scored["final_score"]
    reaches_higher_tier = delta > 0 and alt_scored["tier"] != chosen_scored["tier"]
    if delta >= SUGGESTION_MIN_DELTA or reaches_higher_tier:
        return SuggestedResume(
            id=alt.id, name=alt.name, final_score=alt_scored["final_score"], tier=alt_scored["tier"]
        )
    return None


def _rank_jobs(job_rows: list, resumes: list[_Resume], base: _Resume | None, mode: str):
    """Pure CPU work, so the route runs it in a worker thread, off the event loop."""
    results: list[DiscoveredJobMatch] = []
    for job in job_rows:
        try:
            req = JobExtraction.model_validate(job.parsed_requirements)
        except ValidationError:
            continue
        if not req.required_skills:
            continue

        # Each resume is scored once per job; both modes reuse this list.
        scored = [
            (
                r,
                score_pair(
                    r.skills, r.years, r.embedding,
                    req.required_skills, req.experience_years_required, job.embedding,
                    job_title=job.title,
                ),
            )
            for r in resumes
        ]
        if mode == "best":
            chosen, chosen_scored = max(scored, key=lambda x: x[1]["final_score"])
            suggested = None
        else:
            chosen, chosen_scored = next(x for x in scored if x[0].id == base.id)
            suggested = _suggestion(chosen_scored, [x for x in scored if x[0].id != base.id])

        results.append(
            DiscoveredJobMatch(
                job_id=job.id,
                title=job.title,
                company=job.company,
                source=job.source,
                source_url=job.source_url, company_logo_url=job.company_logo_url,
                weighted_score=chosen_scored["weighted_score"],
                similarity_score=chosen_scored["similarity_score"],
                final_score=chosen_scored["final_score"],
                tier=chosen_scored["tier"],
                strong_matches=chosen_scored["strong_matches"],
                matched_resume=ResumeRef(id=chosen.id, name=chosen.name),
                suggested_resume=suggested,
            )
        )
    return results


@router.get("/matches/discover", response_model=DiscoverMatchesResponse)
async def discover_matches(
    mode: Literal["active", "best"] = Query("active"),
    resume_id: str | None = Query(None),
    all_jobs: bool = Query(False),
    include_low: bool = Query(False),
    per_tier_limit: int = Query(25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if mode == "best" and resume_id is not None:
        raise HTTPException(400, "resume_id can't be combined with mode=best")

    # Only the columns we need: no raw_resume_text.
    rows = (
        await db.execute(
            select(Candidate.id, Candidate.name, Candidate.is_active,
                   Candidate.parsed_skills, Candidate.embedding)
            .where(Candidate.user_id == current_user.id)
            .order_by(Candidate.is_active.desc(), Candidate.created_at.desc())
        )
    ).all()
    if not rows:
        raise HTTPException(404, "No resumes uploaded yet. Upload a resume first.")

    resumes = [r for r in map(_to_resume, rows) if r is not None]

    base: _Resume | None = None
    if mode == "active":
        if resume_id is not None:
            base_row = next((r for r in rows if r.id == resume_id), None)
            if base_row is None:
                raise HTTPException(404, "Resume not found")
        else:
            base_row = next((r for r in rows if r.is_active), rows[0])
        base = next((r for r in resumes if r.id == base_row.id), None)
        if base is None:
            raise HTTPException(422, "The selected resume's data is invalid. Please re-upload it.")
    elif not resumes:
        raise HTTPException(422, "None of your resumes can be used for matching. Please re-upload one.")

    role_filter_applied = bool(current_user.preferred_roles) and not all_jobs
    query = select(
        Job.id, Job.title, Job.company, Job.source, Job.source_url, Job.company_logo_url, Job.parsed_requirements, Job.embedding
        ).where(
        Job.embedding.is_not(None),
        or_(Job.owner_id.is_(None), Job.owner_id == current_user.id),
    )
    if role_filter_applied:
        query = query.where(
            or_(Job.owner_id == current_user.id, _role_title_filter(current_user.preferred_roles))
        )
    job_rows = (await db.execute(query)).all()

    matches = await run_in_threadpool(_rank_jobs, job_rows, resumes, base, mode)
    matches.sort(key=lambda m: (-m.final_score, m.job_id))  # job_id tie-break keeps order stable

    by_tier: dict[str, list[DiscoveredJobMatch]] = {t: [] for t in TIER_ORDER}
    for m in matches:
        by_tier[m.tier].append(m)

    shown = [t for t in TIER_ORDER if include_low or t != LOW_TIER]
    return DiscoverMatchesResponse(
        mode=mode,
        active_resume=ResumeRef(id=base.id, name=base.name) if base else None,
        resumes_considered=len(resumes),
        role_filter_applied=role_filter_applied,
        preferred_roles=current_user.preferred_roles,
        total_jobs_scored=len(matches),
        hidden_low_matches=0 if include_low else len(by_tier[LOW_TIER]),
        buckets=[
            TierBucket(tier=t, count=len(by_tier[t]), matches=by_tier[t][:per_tier_limit])
            for t in shown
        ],
    )