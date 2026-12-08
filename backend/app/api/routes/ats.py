from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.routes.resumes import _get_owned_resume
from app.core.rate_limit import LLM_ENDPOINT_LIMIT, limiter
from app.db.session import get_db
from app.models.models import ATSReport, Candidate, Job, User
from app.schemas.ats import ATSAnalyzeRequest, ATSReportOut, JobRef
from app.schemas.extraction import JobExtraction, ResumeExtraction
from app.schemas.match import ResumeRef
from app.services.ats import build_report

router = APIRouter()


def _out(row: ATSReport, job: JobRef, resume: ResumeRef) -> ATSReportOut:
    return ATSReportOut(
        id=row.id, job=job, resume=resume, score=row.score, created_at=row.created_at, **row.report
    )


@router.post("/ats/analyze", response_model=ATSReportOut)
@limiter.limit(LLM_ENDPOINT_LIMIT)
async def analyze(
    request: Request,
    payload: ATSAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(Job, payload.job_id)
    if not job or (job.owner_id and job.owner_id != current_user.id):
        raise HTTPException(404, "Job not found")

    if payload.resume_id:
        resume = await _get_owned_resume(db, payload.resume_id, current_user.id)
    else:
        resume = await db.scalar(
            select(Candidate)
            .where(Candidate.user_id == current_user.id)
            .order_by(Candidate.is_active.desc(), Candidate.created_at.desc())
        )
        if resume is None:
            raise HTTPException(404, "No resumes uploaded yet. Upload a resume first.")

    if not resume.raw_resume_text:
        raise HTTPException(422, "This resume has no stored text. Please re-upload it.")
    try:
        req = JobExtraction.model_validate(job.parsed_requirements)
    except ValidationError:
        raise HTTPException(422, "Stored job data is invalid.")
    if not req.required_skills and not req.preferred_skills:
        raise HTTPException(422, "This job has no skills to check against.")
    try:
        skills = ResumeExtraction.model_validate(resume.parsed_skills).skills
    except ValidationError:
        skills = []

    data = await run_in_threadpool(
        build_report, resume.raw_resume_text, skills, req, job.title, job.company
    )

    # One report per (resume, job): a rerun replaces the old one.
    await db.execute(
        delete(ATSReport).where(ATSReport.candidate_id == resume.id, ATSReport.job_id == job.id)
    )
    row = ATSReport(
        candidate_id=resume.id, job_id=job.id, score=data["score"],
        report={k: v for k, v in data.items() if k != "score"},
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)

    return _out(row, JobRef(id=job.id, title=job.title, company=job.company),
                ResumeRef(id=resume.id, name=resume.name or "Resume"))


@router.get("/ats/reports", response_model=list[ATSReportOut])
async def list_reports(
    job_id: str | None = Query(None),
    resume_id: str | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(ATSReport, Job.title, Job.company, Candidate.name)
        .join(Candidate, ATSReport.candidate_id == Candidate.id)
        .join(Job, ATSReport.job_id == Job.id)
        .where(Candidate.user_id == current_user.id)
        .order_by(ATSReport.created_at.desc())
        .limit(50)
    )
    if job_id:
        query = query.where(ATSReport.job_id == job_id)
    if resume_id:
        query = query.where(ATSReport.candidate_id == resume_id)

    rows = (await db.execute(query)).all()
    return [
        _out(r, JobRef(id=r.job_id, title=title, company=company),
             ResumeRef(id=r.candidate_id, name=name or "Resume"))
        for r, title, company, name in rows
    ]