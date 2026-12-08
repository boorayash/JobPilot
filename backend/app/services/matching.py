import numpy as np
import re
"""
Deterministic matching logic. Nothing here calls an LLM — this must stay
reproducible and testable. The Career Agent only ever READS these results,
never computes them.
"""

# Tune these later once you have real data to validate against.
WEIGHT_SKILLS = 0.5
WEIGHT_EXPERIENCE = 0.2
WEIGHT_SIMILARITY = 0.3

# Spelling variants -> one canonical name.
_ALIASES = {
    "js": "javascript", "ts": "typescript",
    "node": "node.js", "nodejs": "node.js",
    "reactjs": "react", "react.js": "react",
    "nextjs": "next.js", "nestjs": "nest.js",
    "postgres": "postgresql", "mongo": "mongodb",
    "k8s": "kubernetes", "golang": "go",
    "html5": "html", "css3": "css", "tailwind": "tailwind css",
    "rest": "rest apis", "rest api": "rest apis", "restful apis": "rest apis",
    "no-sql": "nosql", "nosql databases": "nosql",
    "relational database": "rdbms", "relational databases": "rdbms",
}

# Having the key skill also counts as having these (conservative on purpose).
_IMPLIES = {
    "postgresql": {"sql", "rdbms"}, "mysql": {"sql", "rdbms"},
    "sqlite": {"sql", "rdbms"}, "mariadb": {"sql", "rdbms"},
    "mongodb": {"nosql"}, "mongoose": {"mongodb"},
    "typescript": {"javascript"}, "react": {"javascript"}, "node.js": {"javascript"},
    "next.js": {"react"}, "react native": {"react"},
    "nest.js": {"node.js", "typescript"}, "express": {"node.js"}, "express.js": {"node.js"},
    "tailwind css": {"css"},
    "aws": {"cloud"}, "gcp": {"cloud"}, "azure": {"cloud"},
}


def cosine_similarity(vec_a, vec_b) -> float:
    """
    Both vectors come from embed_text(), which normalizes to unit length,
    so a plain dot product IS the cosine similarity. Clamped to 0..1 because
    float rounding can push it slightly outside, and combine_final_score
    assumes that range.
    """
    similarity = float(np.dot(vec_a, vec_b))
    return max(0.0, min(1.0, similarity))

def canon_skill(skill: str) -> str:
    s = skill.lower().strip()
    return _ALIASES.get(s, s)


def expand_skills(skills: list[str]) -> set[str]:
    """Canonicalize, then follow implications until nothing new is added (so
    mongoose -> mongodb -> nosql works)."""
    have = {canon_skill(s) for s in skills}
    while True:
        extra = set().union(*(_IMPLIES.get(s, set()) for s in have)) - have
        if not extra:
            return have
        have |= extra


def skill_overlap(candidate_skills: list[str], required_skills: list[str]) -> tuple[float, dict]:
    """Returns (overlap_fraction, breakdown). Breakdown keeps the job's original casing."""
    if not required_skills:
        # No requirements means nothing to measure. Never score that as a perfect match.
        return 0.0, {"strong": [], "missing": []}

    have = expand_skills(candidate_skills)
    strong = [s for s in required_skills if canon_skill(s) in have]
    missing = [s for s in required_skills if canon_skill(s) not in have]
    return len(strong) / len(required_skills), {"strong": strong, "missing": missing}


def experience_match(candidate_years: float, required_years: float) -> float:
    """1.0 if candidate meets/exceeds requirement, tapering off below it."""
    if required_years <= 0:
        return 1.0
    if candidate_years >= required_years:
        return 1.0
    return max(0.0, candidate_years / required_years)


# Checked in order; first match wins.
_SENIORITY = [
    (re.compile(r"\b(intern|internship|trainee|fresher|graduate|junior|jr)\b", re.I), 0.0),
    (re.compile(r"\b(principal|staff engineer|head of|director)\b", re.I), 8.0),
    (re.compile(r"\blead\b", re.I), 6.0),
    (re.compile(r"\b(senior|sr)\b", re.I), 5.0),
]


def resolve_required_years(stated: float | None, title: str = "") -> float | None:
    """Years the role needs, or None when the posting gives no way to tell.
    Stated years win; otherwise infer from the title's seniority word."""
    if stated and stated > 0:
        return stated
    for pattern, years in _SENIORITY:
        if pattern.search(title or ""):
            return years
    return None


def compute_weighted_score(
    candidate_skills: list[str],
    required_skills: list[str],
    candidate_years: float,
    required_years: float | None,
) -> tuple[float, dict]:
    overlap, breakdown = skill_overlap(candidate_skills, required_skills)
    if required_years is None:
        # Experience unknown: don't score it, skills alone carry the weighted part.
        return overlap, breakdown

    exp_score = experience_match(candidate_years, required_years)
    weighted = (overlap * (WEIGHT_SKILLS / (WEIGHT_SKILLS + WEIGHT_EXPERIENCE))) + (
        exp_score * (WEIGHT_EXPERIENCE / (WEIGHT_SKILLS + WEIGHT_EXPERIENCE))
    )
    return weighted, breakdown


def combine_final_score(
    weighted_score: float, similarity_score: float, experience_known: bool = True
) -> float:
    """similarity_score expected in [0, 1]. When experience is unknown its weight is
    dropped and the rest re-normalized: (0.5*skills + 0.3*similarity) / 0.8."""
    non_similarity_weight = WEIGHT_SKILLS + (WEIGHT_EXPERIENCE if experience_known else 0.0)
    total = non_similarity_weight + WEIGHT_SIMILARITY
    return (weighted_score * non_similarity_weight + similarity_score * WEIGHT_SIMILARITY) / total


TIER_ORDER = ("Strong Match", "Good Match", "Stretch", "Low Match")


def classify_tier(final_score: float) -> str:
    if final_score >= 0.75:
        return "Strong Match"
    if final_score >= 0.55:
        return "Good Match"
    if final_score >= 0.35:
        return "Stretch"
    return "Low Match"


def score_pair(
    candidate_skills: list[str],
    candidate_years: float,
    candidate_embedding: list[float],
    required_skills: list[str],
    required_years: float | None,
    job_embedding: list[float],
    job_title: str = "",
) -> dict:
    """Full deterministic match breakdown and tier for one candidate/job pair.
    required_years is what the posting states; job_title lets us infer it when it doesn't."""
    req = resolve_required_years(required_years, job_title)
    weighted, breakdown = compute_weighted_score(
        candidate_skills, required_skills, candidate_years, req
    )
    similarity = cosine_similarity(candidate_embedding, job_embedding)
    final = combine_final_score(weighted, similarity, experience_known=req is not None)
    return {
        "weighted_score": weighted,
        "similarity_score": similarity,
        "final_score": final,
        "tier": classify_tier(final),
        "strong_matches": breakdown,
        "required_years": req,
        "experience_known": req is not None,
    }