import logging
from typing import TypeVar

from groq import APIError, Groq
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.core.errors import LLMOutputError, LLMUnavailableError

logger = logging.getLogger(__name__)

# timeout stops a hung call blocking a request forever; max_retries covers
# connection errors, 429s and 5xx inside the SDK.
_client = Groq(api_key=settings.groq_api_key, timeout=30.0, max_retries=1)

T = TypeVar("T", bound=BaseModel)

MAX_ATTEMPTS = 2  # first try + one corrective retry


def _call_groq(messages: list[dict]) -> str:
    try:
        response = _client.chat.completions.create(
            model=settings.groq_model,
            messages=messages,
            response_format={"type": "json_object"},
            temperature=0.1,  # low: we want consistent extraction, not creativity
        )
    except APIError:
        # The real cause (bad key, rate limit, outage) goes to the server log; the user sees a generic 503.
        logger.exception("Groq API call failed")
        raise LLMUnavailableError()
    return response.choices[0].message.content or ""


def _summarize(exc: ValidationError) -> str:
    errors = exc.errors(include_input=False)[:5]  # never echo document text into logs or prompts
    return "; ".join(
        f"{'.'.join(str(p) for p in e['loc']) or 'output'}: {e['msg']}" for e in errors
    )


def extract_structured(system_prompt: str, user_content: str, schema: type[T]) -> T:
    """Call the LLM and return a *validated* schema instance. Never returns unchecked data."""
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content},
    ]
    for attempt in range(1, MAX_ATTEMPTS + 1):
        raw = _call_groq(messages)
        try:
            return schema.model_validate_json(raw)  # parses JSON and validates in one step
        except ValidationError as exc:
            problem = _summarize(exc)
            logger.warning("LLM output failed validation (attempt %d/%d): %s", attempt, MAX_ATTEMPTS, problem)
            if raw:  # an empty assistant turn would be rejected by the API, so skip it
                messages = messages + [
                    {"role": "assistant", "content": raw},
                    {
                        "role": "user",
                        "content": f"Your previous output was rejected: {problem}. "
                        "Return ONLY a corrected JSON object that follows the required schema.",
                    },
                ]
    raise LLMOutputError()