from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.errors import UnusableDocumentError
from app.core.rate_limit import LLM_ENDPOINT_LIMIT, limiter
from app.db.session import get_db
from app.models.models import Job, User
from app.services.embeddings import embed_text
from app.services.job_parser import parse_job
from app.services.pdf_utils import extract_text_from_pdf, read_pdf_upload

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