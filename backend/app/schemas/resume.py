from datetime import datetime
from pydantic import BaseModel, ConfigDict


class ResumeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    is_active: bool
    parsed_skills: dict
    created_at: datetime


class ResumeUploadResponse(BaseModel):
    id: str
    name: str
    is_active: bool
    parsed: dict
