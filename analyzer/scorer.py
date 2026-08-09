"""
scorer.py
---------
Compares a resume's extracted profile against a job description's
profile and produces a weighted match score (0-100), all with plain
Python arithmetic and set operations - no ML libraries required.

Scoring weights (tune these to taste):
    Skills match      -> 65%
    Experience match  -> 20%
    Education match   -> 15%
"""

SKILL_WEIGHT = 0.65
EXPERIENCE_WEIGHT = 0.20
EDUCATION_WEIGHT = 0.15


def score_skills(jd_skills: set, resume_skills: set):
    """
    Returns (score_0_to_100, matched_skills, missing_skills).
    If the JD lists no recognizable skills, we treat this component as
    a perfect score so it doesn't unfairly punish the resume.
    """
    if not jd_skills:
        return 100.0, set(), set()

    matched = jd_skills & resume_skills
    missing = jd_skills - resume_skills
    score = (len(matched) / len(jd_skills)) * 100
    return round(score, 2), matched, missing


def score_experience(jd_years, resume_years):
    """
    If JD doesn't specify years, this component is a perfect score.
    If resume meets or exceeds the requirement, full marks.
    Otherwise, partial credit proportional to how close they are.
    """
    if jd_years is None:
        return 100.0
    if resume_years is None:
        return 0.0
    if resume_years >= jd_years:
        return 100.0
    return round((resume_years / jd_years) * 100, 2)


def score_education(jd_rank, resume_rank):
    """
    If JD doesn't specify a degree requirement, this component is a
    perfect score. Otherwise compare degree "seniority" ranks
    (see skills_db.DEGREES).
    """
    if jd_rank is None:
        return 100.0
    if resume_rank is None:
        return 0.0
    if resume_rank >= jd_rank:
        return 100.0
    # partial credit for being one level below (e.g. bachelor vs master)
    return round((resume_rank / jd_rank) * 100, 2)


def compute_match(jd_profile: dict, resume_profile: dict) -> dict:
    """Combine all sub-scores into a single weighted final score with full detail."""
    skill_score, matched, missing = score_skills(
        jd_profile["skills"], resume_profile["skills"]
    )
    exp_score = score_experience(
        jd_profile["experience_years"], resume_profile["experience_years"]
    )
    edu_score = score_education(
        jd_profile["degree_rank"], resume_profile["degree_rank"]
    )

    final_score = (
        skill_score * SKILL_WEIGHT
        + exp_score * EXPERIENCE_WEIGHT
        + edu_score * EDUCATION_WEIGHT
    )

    return {
        "final_score": round(final_score, 2),
        "skill_score": skill_score,
        "experience_score": exp_score,
        "education_score": edu_score,
        "matched_skills": sorted(matched),
        "missing_skills": sorted(missing),
        "resume_experience_years": resume_profile["experience_years"],
        "required_experience_years": jd_profile["experience_years"],
        "resume_degree": resume_profile["degree"],
        "required_degree": jd_profile["degree"],
    }
