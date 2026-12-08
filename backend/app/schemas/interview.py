from datetime import datetime

from pydantic import BaseModel

from app.schemas.ats import JobRef


# ---- what the LLM returns ----
class GeneratedQuestion(BaseModel):
    text: str
    kind: str
    skill: str | None = None
    key_points: list[str]


class InterviewQuestionsExtraction(BaseModel):
    questions: list[GeneratedQuestion]


class AnswerJudgement(BaseModel):
    covered: list[bool]
    has_example: bool
    explains_reasoning: bool
    feedback: str
    improvement: str


# ---- what the API returns ----
class QuestionOut(BaseModel):
    id: str
    text: str
    kind: str
    skill: str | None = None  # key_points stay hidden until the question is answered


class KeyPointResult(BaseModel):
    text: str
    covered: bool


class ScorePart(BaseModel):
    label: str
    points: float
    max_points: float


class EvaluationOut(BaseModel):
    score: int
    label: str
    key_points: list[KeyPointResult]
    parts: list[ScorePart]
    word_count: int
    feedback: str
    improvement: str


class AnswerOut(BaseModel):
    question_id: str
    answer: str
    evaluation: EvaluationOut


class SessionOut(BaseModel):
    id: str
    job: JobRef
    questions: list[QuestionOut]
    answers: dict[str, AnswerOut]
    created_at: datetime


class SessionSummary(BaseModel):
    id: str
    job: JobRef
    total: int
    answered: int
    average_score: float | None
    created_at: datetime


class SessionCreate(BaseModel):
    job_id: str


class AnswerRequest(BaseModel):
    question_id: str
    answer: str