from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import MAX_RESUMES_PER_USER
from app.core.errors import UnusableDocumentError
from app.core.rate_limit import LLM_ENDPOINT_LIMIT, limiter
from app.db.session import get_db
from app.models.models import Candidate, MatchResult, User
from app.schemas.auth import MessageResponse
from app.schemas.resume import ResumeSummary, ResumeUploadResponse
from app.services.embeddings import embed_text
from app.services.pdf_utils import extract_text_from_pdf, read_pdf_upload
from app.services.resume_parser import parse_resume

router = APIRouter()

MIN_RESUME_CHARS = 50
MAX_RESUME_NAME_LEN = 100


def _clean_label(value: str | None) -> str:
    if not value:
        return ""
    # Non-printable characters become spaces, then whitespace runs collapse to one space.
    spaced = "".join(ch if ch.isprintable() else " " for ch in value)
    return " ".join(spaced.split())[:MAX_RESUME_NAME_LEN]


def _resolve_resume_name(
    provided_name: str | None,
    filename: str | None,
    past_roles: list[str],
    user_email: str,
) -> str:
    """Guarantee a non-empty, human-readable label for every uploaded resume."""
    for candidate in (
        provided_name,
        Path(filename).stem if filename else None,
        past_roles[0] if past_roles else None,
        user_email.split("@", 1)[0],
    ):
        label = _clean_label(candidate)
        if label:
            return label
    return "Resume"


async def _get_owned_resume(db: AsyncSession, resume_id: str, user_id: str) -> Candidate:
    resume = await db.scalar(
        select(Candidate).where(Candidate.id == resume_id, Candidate.user_id == user_id)
    )
    if resume is None:
        raise HTTPException(404, "Resume not found")
    return resume


@router.post("/resumes", response_model=ResumeUploadResponse, status_code=201)
@limiter.limit(LLM_ENDPOINT_LIMIT)
async def upload_resume(
    request: Request,
    file: UploadFile = File(...),
    name: str | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing_count = await db.scalar(
        select(func.count()).select_from(Candidate).where(Candidate.user_id == current_user.id)
    )
    if (existing_count or 0) >= MAX_RESUMES_PER_USER:
        raise HTTPException(
            400,
            f"Resume limit reached ({MAX_RESUMES_PER_USER}). Delete an inactive resume before uploading another.",
        )

    pdf_bytes = await read_pdf_upload(file)

    # The PDF parser, the Groq SDK and the embedding model are all blocking code.
    # Called directly inside an async route they'd freeze every other request,
    # so each runs in a worker thread.
    raw_text = await run_in_threadpool(extract_text_from_pdf, pdf_bytes)
    if len(raw_text) < MIN_RESUME_CHARS:
        raise UnusableDocumentError(
            "No readable text found in this PDF. If it's a scan or an image, upload a text-based PDF."
        )

    parsed = await run_in_threadpool(parse_resume, raw_text)
    vector = await run_in_threadpool(embed_text, parsed.embedding_text())
    resolved_name = _resolve_resume_name(name, file.filename, parsed.past_roles, current_user.email)

    # Newly uploaded resume becomes the user's active resume.
    await db.execute(
        update(Candidate)
        .where(Candidate.user_id == current_user.id, Candidate.is_active.is_(True))
        .values(is_active=False)
    )

    candidate = Candidate(
        user_id=current_user.id,
        name=resolved_name,
        raw_resume_text=raw_text,
        parsed_skills=parsed.model_dump(),
        embedding=vector,
        is_active=True,
    )
    db.add(candidate)
    await db.commit()
    await db.refresh(candidate)

    return ResumeUploadResponse(
        id=candidate.id,
        name=candidate.name,
        is_active=candidate.is_active,
        parsed=candidate.parsed_skills,
    )


@router.get("/resumes", response_model=list[ResumeSummary])
async def list_resumes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Only the columns we return. Full rows would drag in raw_resume_text and the embedding.
    rows = await db.execute(
        select(
            Candidate.id,
            Candidate.name,
            Candidate.is_active,
            Candidate.parsed_skills,
            Candidate.created_at,
        )
        .where(Candidate.user_id == current_user.id)
        .order_by(Candidate.is_active.desc(), Candidate.created_at.desc())
    )
    return [
        ResumeSummary(
            id=r.id,
            name=r.name,
            is_active=r.is_active,
            parsed_skills=r.parsed_skills,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.patch("/resumes/{resume_id}/activate", response_model=ResumeSummary)
async def activate_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target = await _get_owned_resume(db, resume_id, current_user.id)

    await db.execute(
        update(Candidate)
        .where(Candidate.user_id == current_user.id, Candidate.id != target.id)
        .values(is_active=False)
    )
    target.is_active = True
    await db.commit()
    await db.refresh(target)
    return target


@router.delete("/resumes/{resume_id}", response_model=MessageResponse)
async def delete_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target = await _get_owned_resume(db, resume_id, current_user.id)

    total_count = await db.scalar(
        select(func.count()).select_from(Candidate).where(Candidate.user_id == current_user.id)
    )
    if (total_count or 0) <= 1:
        raise HTTPException(
            400,
            "You need at least one resume. Upload another before deleting this one.",
        )
    if target.is_active:
        raise HTTPException(
            400,
            "Cannot delete your active resume. Activate another resume first.",
        )

    await db.execute(delete(MatchResult).where(MatchResult.candidate_id == target.id))
    await db.delete(target)
    await db.commit()
    return MessageResponse(message="Resume deleted.")
