from pydantic import BaseModel

from app.schemas.match import ResumeRef, SuggestedResume


class JobSkill(BaseModel):
    name: str
    have: bool


class JobInfo(BaseModel):
    id: str
    title: str
    company: str | None
    source: str
    source_url: str | None
    company_logo_url: str | None
    is_private: bool
    experience_years_required: float | None = None
    responsibilities: list[str]


class ScoreBreakdown(BaseModel):
    skills_overlap: float
    experience_fit: float | None  # None if experience is unknown
    similarity: float
    weights: dict[str, float]  # how much each part counts toward the final score


class JobMatchDetail(BaseModel):
    resume: ResumeRef
    candidate_years: float
    weighted_score: float
    similarity_score: float
    final_score: float
    tier: str
    breakdown: ScoreBreakdown
    required_skills: list[JobSkill]
    preferred_skills: list[JobSkill]
    suggested_resume: SuggestedResume | None = None


class JobDetailResponse(BaseModel):
    job: JobInfo
    match: JobMatchDetail