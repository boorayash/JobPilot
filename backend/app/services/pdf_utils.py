from io import BytesIO
from itertools import islice

from fastapi import UploadFile
from pypdf import PdfReader

from app.core.errors import UnusableDocumentError

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_PAGES = 15


async def read_pdf_upload(file: UploadFile) -> bytes:
    # Read at most MAX+1 bytes so a huge upload can never fill memory.
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise UnusableDocumentError("PDF is too large (max 5 MB).", 413)
    # Magic bytes, not content_type: the client controls the content-type header.
    if not data.startswith(b"%PDF-"):
        raise UnusableDocumentError("That file isn't a valid PDF.", 415)
    return data


def extract_text_from_pdf(file_bytes: bytes) -> str:
    try:
        reader = PdfReader(BytesIO(file_bytes))
        # Many exported resumes are "encrypted" with an empty password; decrypt("") opens those.
        if reader.is_encrypted and not reader.decrypt(""):
            raise UnusableDocumentError("This PDF is password-protected.")
        parts = [page.extract_text() or "" for page in islice(reader.pages, MAX_PAGES)]
    except UnusableDocumentError:
        raise
    except Exception:
        raise UnusableDocumentError("We couldn't read this PDF. It may be corrupted.")
    return "\n".join(parts).strip()