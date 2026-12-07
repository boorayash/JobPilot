from typing import Literal

from pydantic import BaseModel


class MatchRequest(BaseModel):
    candidate_id: str
    job_id: str


class MatchResponse(BaseModel):
    id: str
    weighted_score: float
    similarity_score: float
    final_score: float
    strong_matches: dict


class ResumeRef(BaseModel):
    id: str
    name: str


class SuggestedResume(BaseModel):
    id: str
    name: str
    final_score: float
    tier: str


class SkillBreakdown(BaseModel):
    strong: list[str]
    missing: list[str]


class DiscoveredJobMatch(BaseModel):
    job_id: str
    title: str
    company: str | None
    source: str
    source_url: str | None = None
    company_logo_url: str | None = None
    weighted_score: float
    similarity_score: float
    final_score: float
    tier: str
    strong_matches: SkillBreakdown
    matched_resume: ResumeRef
    suggested_resume: SuggestedResume | None = None


class TierBucket(BaseModel):
    tier: str
    count: int                      # total in this tier, before the per-tier limit
    matches: list[DiscoveredJobMatch]


class DiscoverMatchesResponse(BaseModel):
    mode: Literal["active", "best"]
    active_resume: ResumeRef | None  # None in best mode
    resumes_considered: int
    role_filter_applied: bool
    preferred_roles: list[str]
    total_jobs_scored: int
    hidden_low_matches: int
    buckets: list[TierBucket]