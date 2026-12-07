from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class LLMUnavailableError(Exception):
    """Groq is down, timing out, or rate-limiting us."""


class LLMOutputError(Exception):
    """The model kept returning output we couldn't use, even after a corrective retry."""


class UnusableDocumentError(Exception):
    """The uploaded document can't be used (bad file, no text, no skills found).
    The message is shown to the user, so keep it human-readable."""

    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(LLMUnavailableError)
    async def _llm_unavailable(request: Request, exc: LLMUnavailableError):
        return JSONResponse(
            status_code=503,
            content={"detail": "The AI service is temporarily unavailable. Please try again in a moment."},
        )

    @app.exception_handler(LLMOutputError)
    async def _llm_output(request: Request, exc: LLMOutputError):
        return JSONResponse(
            status_code=502,
            content={"detail": "We couldn't analyze this document right now. Please try again."},
        )

    @app.exception_handler(UnusableDocumentError)
    async def _unusable_document(request: Request, exc: UnusableDocumentError):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})