from datetime import datetime

from pydantic import BaseModel

from app.schemas.match import ResumeRef


class ATSCheck(BaseModel):
    key: str
    label: str
    points: float
    max_points: float
    detail: str


class ATSKeywords(BaseModel):
    found: list[str]
    implied: list[str]  # not written literally, but the resume shows a related skill
    missing_required: list[str]
    missing_preferred: list[str]


class ATSSuggestion(BaseModel):
    area: str
    advice: str


class ATSSuggestionsExtraction(BaseModel):
    suggestions: list[ATSSuggestion]


class ATSAnalyzeRequest(BaseModel):
    job_id: str
    resume_id: str | None = None  # defaults to the active resume


class JobRef(BaseModel):
    id: str
    title: str
    company: str | None = None


class ATSReportOut(BaseModel):
    id: str
    job: JobRef
    resume: ResumeRef
    score: float
    checks: list[ATSCheck]
    keywords: ATSKeywords
    suggestions: list[ATSSuggestion]
    suggestions_failed: bool
    created_at: datetime