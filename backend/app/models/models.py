import uuid
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy import Boolean
from datetime import datetime

from sqlalchemy import String, Text, Float, DateTime, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from pgvector.sqlalchemy import Vector

from app.db.base import Base

EMBEDDING_DIM = 384  # all-MiniLM-L6-v2 output size

class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    preferred_roles: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    candidates: Mapped[list["Candidate"]] = relationship(back_populates="user")


class Candidate(Base):
    __tablename__ = "candidates"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String, nullable=True)
    raw_resume_text: Mapped[str] = mapped_column(Text, nullable=True)
    parsed_skills: Mapped[dict] = mapped_column(JSON, default=dict)
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIM), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)  # the user's "default" resume for matching
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="candidates")
    match_results: Mapped[list["MatchResult"]] = relationship(back_populates="candidate")
    

class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str] = mapped_column(String)
    company: Mapped[str] = mapped_column(String, nullable=True)
    source: Mapped[str] = mapped_column(String, default="seed")  # "seed" | "scraper:<name>"
    source_url: Mapped[str | None] = mapped_column(String, nullable=True)  # link back to the original listing
    company_logo_url: Mapped[str | None] = mapped_column(String, nullable=True) 
    owner_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=True)  # NULL = shared (seeded), set = private to that user
    raw_description: Mapped[str] = mapped_column(Text)
    parsed_requirements: Mapped[dict] = mapped_column(JSON, default=dict)  # {"required_skills": [...], ...}
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIM), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    match_results: Mapped[list["MatchResult"]] = relationship(back_populates="job")


class MatchResult(Base):
    __tablename__ = "match_results"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id: Mapped[str] = mapped_column(ForeignKey("candidates.id"), index=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("jobs.id"), index=True)

    weighted_score: Mapped[float] = mapped_column(Float)       # deterministic skill/experience overlap
    similarity_score: Mapped[float] = mapped_column(Float)     # embedding cosine similarity
    final_score: Mapped[float] = mapped_column(Float)          # combined, used for ranking

    strong_matches: Mapped[dict] = mapped_column(JSON, default=dict)   # {"strong": [...], "partial": [...], "missing": [...]}
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    candidate: Mapped["Candidate"] = relationship(back_populates="match_results")
    job: Mapped["Job"] = relationship(back_populates="match_results")

class ATSReport(Base):
    __tablename__ = "ats_reports"
    __table_args__ = (UniqueConstraint("candidate_id", "job_id"),)  # one report per resume+job; reruns replace it

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id: Mapped[str] = mapped_column(ForeignKey("candidates.id", ondelete="CASCADE"), index=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), index=True)
    score: Mapped[float] = mapped_column(Float)
    report: Mapped[dict] = mapped_column(JSON, default=dict)  # checks, keywords, suggestions
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), index=True)
    questions: Mapped[list] = mapped_column(JSON, default=list)  # [{id, text, kind, skill, key_points}]
    answers: Mapped[dict] = mapped_column(JSON, default=dict)    # {question_id: {question_id, answer, evaluation}}
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)