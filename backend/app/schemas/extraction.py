import math
import re
from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator

from app.core.skills import normalize_skills

MAX_YEARS = 50.0


def _coerce_years(v: Any) -> float:
    """3, 3.5, "3", "3+", "3-5 years" all work; null or garbage becomes 0. Clamped to 0..50."""
    if v is None or isinstance(v, bool):
        return 0.0
    if isinstance(v, (int, float)):
        years = float(v)
    elif isinstance(v, str):
        match = re.search(r"\d+(?:\.\d+)?", v)
        years = float(match.group()) if match else 0.0
    else:
        return 0.0
    if not math.isfinite(years):
        return 0.0
    return max(0.0, min(MAX_YEARS, years))


def _clean_text(v: Any, max_len: int) -> str:
    if not isinstance(v, str):
        return ""
    return " ".join(v.split())[:max_len]


def _short_text(v: Any) -> str:
    return _clean_text(v, 150)


def _clean_skills(v: Any) -> list[str]:
    return normalize_skills(v) if isinstance(v, list) else []


def _clean_text_list(v: Any) -> list[str]:
    if not isinstance(v, list):
        return []
    seen: set[str] = set()
    result: list[str] = []
    for item in v:
        text = _clean_text(item, 200)
        if text and text.lower() not in seen:
            seen.add(text.lower())
            result.append(text)
        if len(result) >= 20:
            break
    return result


Years = Annotated[float, BeforeValidator(_coerce_years)]
SkillList = Annotated[list[str], BeforeValidator(_clean_skills)]
TextList = Annotated[list[str], BeforeValidator(_clean_text_list)]
ShortText = Annotated[str, BeforeValidator(_short_text)]


class ResumeExtraction(BaseModel):
    skills: SkillList  # required key: if the model omits it, validation fails and triggers a retry
    experience_years: Years = 0.0
    education: TextList = []
    past_roles: TextList = []

    def embedding_text(self) -> str:
        parts = []
        if self.skills:
            parts.append("Skills: " + ", ".join(self.skills))
        if self.past_roles:
            parts.append("Roles: " + "; ".join(self.past_roles))
        if self.education:
            parts.append("Education: " + "; ".join(self.education))
        return ". ".join(parts)


class JobExtraction(BaseModel):
    title: ShortText = ""
    company: ShortText = ""
    required_skills: SkillList  # required key, same reason as above
    preferred_skills: SkillList = []
    experience_years_required: Years = 0.0
    responsibilities: TextList = []

    def embedding_text(self) -> str:
        parts = []
        if self.title:
            parts.append(self.title)
        if self.required_skills:
            parts.append("Required skills: " + ", ".join(self.required_skills))
        if self.preferred_skills:
            parts.append("Preferred skills: " + ", ".join(self.preferred_skills))
        if self.responsibilities:
            parts.append("Responsibilities: " + "; ".join(self.responsibilities))
        return ". ".join(parts)