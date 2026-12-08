from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import ValidationError
from sqlalchemy import select

from app.api.deps import get_current_user
from app.core.errors import UnusableDocumentError
from app.core.rate_limit import LLM_ENDPOINT_LIMIT, limiter
from app.db.session import get_db
from app.models.models import Job, User
from app.services.embeddings import embed_text
from app.services.job_parser import parse_job
from app.services.pdf_utils import extract_text_from_pdf, read_pdf_upload
from app.api.routes.matches import _suggestion, _to_resume
from app.models.models import Candidate, Job, User
from app.schemas.extraction import JobExtraction
from app.schemas.job import JobDetailResponse, JobInfo, JobMatchDetail, JobSkill, ScoreBreakdown
from app.schemas.match import ResumeRef
from app.services.matching import (
    WEIGHT_EXPERIENCE,
    WEIGHT_SIMILARITY,
    WEIGHT_SKILLS,
    canon_skill,
    expand_skills,
    experience_match,
    score_pair,
    skill_overlap,
)

router = APIRouter()

MIN_JOB_CHARS = 40
MAX_JOB_TEXT_CHARS = 20_000


@router.post("/jobs")
@limiter.limit(LLM_ENDPOINT_LIMIT)
async def upload_job(
    request: Request,
    file: UploadFile | None = File(None),
    text: str | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not file and not text:
        raise HTTPException(400, "Provide either a PDF file or pasted text")
    if file and text:
        raise HTTPException(400, "Provide only one of: file or text, not both")

    if file:
        pdf_bytes = await read_pdf_upload(file)
        raw_text = await run_in_threadpool(extract_text_from_pdf, pdf_bytes)
    else:
        if len(text) > MAX_JOB_TEXT_CHARS:
            raise UnusableDocumentError("Job description is too long (max 20,000 characters).", 413)
        raw_text = text.strip()

    if len(raw_text) < MIN_JOB_CHARS:
        raise UnusableDocumentError("The job description is too short to analyze.")

    parsed = await run_in_threadpool(parse_job, raw_text)
    vector = await run_in_threadpool(embed_text, parsed.embedding_text())

    job = Job(
       title=parsed.title or "Untitled",
        company=parsed.company or None,
        raw_description=raw_text,
        parsed_requirements=parsed.model_dump(),
        embedding=vector,
        source="pasted",
        owner_id=current_user.id,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    return {"id": job.id, "parsed": parsed.model_dump()}

def _score_all(resumes, req: JobExtraction, job_embedding, job_title: str):
    """Pure arithmetic, so the route runs it in a worker thread like discover does."""
    return [
        (
            r,
            score_pair(
                r.skills, r.years, r.embedding,
                req.required_skills, req.experience_years_required, job_embedding,
                job_title=job_title,
            ),
        )
        for r in resumes
    ]


@router.get("/jobs/{job_id}", response_model=JobDetailResponse)
async def get_job(
    job_id: str,
    resume_id: str | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(Job, job_id)
    if not job or (job.owner_id and job.owner_id != current_user.id):
        raise HTTPException(404, "Job not found")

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

    chosen_id = resume_id or next((r.id for r in rows if r.is_active), rows[0].id)
    if not any(r.id == chosen_id for r in rows):
        raise HTTPException(404, "Resume not found")

    resumes = [r for r in map(_to_resume, rows) if r is not None]
    chosen = next((r for r in resumes if r.id == chosen_id), None)
    if chosen is None:
        raise HTTPException(422, "The selected resume's data is invalid. Please re-upload it.")

    try:
        req = JobExtraction.model_validate(job.parsed_requirements)
    except ValidationError:
        raise HTTPException(422, "Stored job data is invalid.")
    if not req.required_skills or job.embedding is None:
        raise HTTPException(422, "This job can't be scored.")

    scored_all = await run_in_threadpool(_score_all, resumes, req, job.embedding, job.title)
    chosen_scored = next(s for r, s in scored_all if r.id == chosen.id)
    suggested = _suggestion(chosen_scored, [x for x in scored_all if x[0].id != chosen.id])

    overlap, _ = skill_overlap(chosen.skills, req.required_skills)
    have = expand_skills(chosen.skills)
    has = lambda name: canon_skill(name) in have  # noqa: E731

    return JobDetailResponse(
        job=JobInfo(
            id=job.id,
            title=job.title,
            company=job.company,
            source=job.source,
            source_url=job.source_url,
            company_logo_url=job.company_logo_url,
            is_private=job.owner_id is not None,
            experience_years_required=chosen_scored["required_years"],
            responsibilities=req.responsibilities,
        ),
        match=JobMatchDetail(
            resume=ResumeRef(id=chosen.id, name=chosen.name),
            candidate_years=chosen.years,
            weighted_score=chosen_scored["weighted_score"],
            similarity_score=chosen_scored["similarity_score"],
            final_score=chosen_scored["final_score"],
            tier=chosen_scored["tier"],
            breakdown=ScoreBreakdown(
                skills_overlap=overlap,
                experience_fit=(
                    experience_match(chosen.years, chosen_scored["required_years"])
                    if chosen_scored["experience_known"]
                    else None
                ),
                similarity=chosen_scored["similarity_score"],
                weights={
                    "skills": WEIGHT_SKILLS,
                    "experience": WEIGHT_EXPERIENCE,
                    "similarity": WEIGHT_SIMILARITY,
                },
            ),
            required_skills=[JobSkill(name=s, have=has(s)) for s in req.required_skills],
            preferred_skills=[JobSkill(name=s, have=has(s)) for s in req.preferred_skills],
            suggested_resume=suggested,
        ),
    )