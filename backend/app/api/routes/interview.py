import logging

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.rate_limit import LLM_ENDPOINT_LIMIT, limiter
from app.db.session import get_db
from app.models.models import InterviewSession, Job, User
from app.schemas.ats import JobRef
from app.schemas.extraction import JobExtraction
from app.schemas.interview import (
    AnswerOut,
    AnswerRequest,
    QuestionOut,
    SessionCreate,
    SessionOut,
    SessionSummary,
)
from app.services.interview import evaluate_answer, generate_questions

log = logging.getLogger(__name__)
router = APIRouter()

MIN_ANSWER_CHARS = 20
MAX_ANSWER_CHARS = 3000


def _session_out(s: InterviewSession, job_ref: JobRef) -> SessionOut:
    return SessionOut(
        id=s.id,
        job=job_ref,
        questions=[QuestionOut(**{k: q[k] for k in ("id", "text", "kind", "skill")}) for q in s.questions],
        answers={qid: AnswerOut(**a) for qid, a in s.answers.items()},
        created_at=s.created_at,
    )


async def _owned_session(db: AsyncSession, session_id: str, user_id: str):
    row = (
        await db.execute(
            select(InterviewSession, Job.title, Job.company)
            .join(Job, InterviewSession.job_id == Job.id)
            .where(InterviewSession.id == session_id, InterviewSession.user_id == user_id)
        )
    ).first()
    if row is None:
        raise HTTPException(404, "Practice session not found")
    return row


@router.post("/interview/sessions", response_model=SessionOut, status_code=201)
@limiter.limit(LLM_ENDPOINT_LIMIT)
async def create_session(
    request: Request,
    payload: SessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(Job, payload.job_id)
    if not job or (job.owner_id and job.owner_id != current_user.id):
        raise HTTPException(404, "Job not found")
    try:
        req = JobExtraction.model_validate(job.parsed_requirements)
    except ValidationError:
        raise HTTPException(422, "Stored job data is invalid.")

    try:
        questions = await run_in_threadpool(generate_questions, job.title, job.company, req)
    except Exception:
        log.exception("Interview question generation failed")
        raise HTTPException(502, "Couldn't write questions right now. Try again in a minute.")

    session = InterviewSession(user_id=current_user.id, job_id=job.id, questions=questions, answers={})
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return _session_out(session, JobRef(id=job.id, title=job.title, company=job.company))


@router.get("/interview/sessions", response_model=list[SessionSummary])
async def list_sessions(
    job_id: str | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(InterviewSession, Job.title, Job.company)
        .join(Job, InterviewSession.job_id == Job.id)
        .where(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.created_at.desc())
        .limit(50)
    )
    if job_id:
        query = query.where(InterviewSession.job_id == job_id)

    out = []
    for s, title, company in (await db.execute(query)).all():
        scores = [a["evaluation"]["score"] for a in s.answers.values()]
        out.append(
            SessionSummary(
                id=s.id,
                job=JobRef(id=s.job_id, title=title, company=company),
                total=len(s.questions),
                answered=len(s.answers),
                average_score=round(sum(scores) / len(scores), 1) if scores else None,
                created_at=s.created_at,
            )
        )
    return out


@router.get("/interview/sessions/{session_id}", response_model=SessionOut)
async def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    s, title, company = await _owned_session(db, session_id, current_user.id)
    return _session_out(s, JobRef(id=s.job_id, title=title, company=company))


@router.post("/interview/sessions/{session_id}/answers", response_model=AnswerOut)
@limiter.limit(LLM_ENDPOINT_LIMIT)
async def submit_answer(
    request: Request,
    session_id: str,
    payload: AnswerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    s, _, _ = await _owned_session(db, session_id, current_user.id)
    question = next((q for q in s.questions if q["id"] == payload.question_id), None)
    if question is None:
        raise HTTPException(404, "Question not found")

    answer = payload.answer.strip()
    if len(answer) < MIN_ANSWER_CHARS:
        raise HTTPException(422, "Write a bit more. A couple of sentences is enough.")
    if len(answer) > MAX_ANSWER_CHARS:
        raise HTTPException(422, f"That answer is too long (max {MAX_ANSWER_CHARS} characters).")

    try:
        evaluation = await run_in_threadpool(evaluate_answer, question, answer)
    except Exception:
        log.exception("Interview answer grading failed")
        raise HTTPException(502, "Couldn't grade that answer right now. Try again in a minute.")

    entry = {"question_id": question["id"], "answer": answer, "evaluation": evaluation}
    s.answers = {**s.answers, question["id"]: entry}  # new dict so SQLAlchemy sees the change
    await db.commit()
    return AnswerOut(**entry)