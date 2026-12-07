import numpy as np
"""
Deterministic matching logic. Nothing here calls an LLM — this must stay
reproducible and testable. The Career Agent only ever READS these results,
never computes them.
"""

# Tune these later once you have real data to validate against.
WEIGHT_SKILLS = 0.5
WEIGHT_EXPERIENCE = 0.2
WEIGHT_SIMILARITY = 0.3



def cosine_similarity(vec_a, vec_b) -> float:
    """
    Both vectors come from embed_text(), which normalizes to unit length,
    so a plain dot product IS the cosine similarity. Clamped to 0..1 because
    float rounding can push it slightly outside, and combine_final_score
    assumes that range.
    """
    similarity = float(np.dot(vec_a, vec_b))
    return max(0.0, min(1.0, similarity))

def skill_overlap(candidate_skills: list[str], required_skills: list[str]) -> tuple[float, dict]:
    """Returns (overlap_fraction, breakdown). Breakdown keeps the job's original casing."""
    if not required_skills:
        # No requirements means nothing to measure. Never score that as a perfect match.
        return 0.0, {"strong": [], "missing": []}

    have = {s.lower().strip() for s in candidate_skills}
    strong = [s for s in required_skills if s.lower().strip() in have]
    missing = [s for s in required_skills if s.lower().strip() not in have]
    return len(strong) / len(required_skills), {"strong": strong, "missing": missing}


def experience_match(candidate_years: float, required_years: float) -> float:
    """1.0 if candidate meets/exceeds requirement, tapering off below it."""
    if required_years <= 0:
        return 1.0
    if candidate_years >= required_years:
        return 1.0
    return max(0.0, candidate_years / required_years)


def compute_weighted_score(
    candidate_skills: list[str],
    required_skills: list[str],
    candidate_years: float,
    required_years: float,
) -> tuple[float, dict]:
    overlap, breakdown = skill_overlap(candidate_skills, required_skills)
    exp_score = experience_match(candidate_years, required_years)

    weighted = (overlap * (WEIGHT_SKILLS / (WEIGHT_SKILLS + WEIGHT_EXPERIENCE))) + (
        exp_score * (WEIGHT_EXPERIENCE / (WEIGHT_SKILLS + WEIGHT_EXPERIENCE))
    )
    return weighted, breakdown


def combine_final_score(weighted_score: float, similarity_score: float) -> float:
    """similarity_score expected in [0, 1] (cosine similarity, already normalized embeddings)."""
    non_similarity_weight = WEIGHT_SKILLS + WEIGHT_EXPERIENCE
    return (weighted_score * non_similarity_weight) + (similarity_score * WEIGHT_SIMILARITY)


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
    required_years: float,
    job_embedding: list[float],
) -> dict:
    """Compute the full deterministic match breakdown and tier for one candidate/job pair."""
    weighted, breakdown = compute_weighted_score(
        candidate_skills, required_skills, candidate_years, required_years
    )
    similarity = cosine_similarity(candidate_embedding, job_embedding)
    final = combine_final_score(weighted, similarity)
    return {
        "weighted_score": weighted,
        "similarity_score": similarity,
        "final_score": final,
        "tier": classify_tier(final),
        "strong_matches": breakdown,
    }
