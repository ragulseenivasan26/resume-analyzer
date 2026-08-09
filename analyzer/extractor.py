"""
extractor.py
------------
Extracts structured signals (skills, degree level, years of experience)
from raw resume / JD text, using only text_utils + skills_db (both
built with the standard library).
"""

import re

from analyzer.text_utils import clean_text, find_ngrams, extract_years_of_experience
from analyzer.skills_db import SKILLS_DB, DEGREES


def extract_skills(text: str) -> set:
    """
    Match known skills (including multi-word ones like 'machine learning')
    against the text. Checks 1-word, 2-word, and 3-word phrases so
    multi-word skills aren't missed.
    """
    cleaned = clean_text(text)
    found = set()

    # single words
    for word in cleaned.split(" "):
        if word in SKILLS_DB:
            found.add(word)

    # 2-word and 3-word phrases (e.g. "machine learning", "power bi")
    for n in (2, 3):
        for phrase in find_ngrams(text, n):
            if phrase in SKILLS_DB:
                found.add(phrase)

    return found


def extract_highest_degree(text: str):
    """
    Return (degree_name, level_rank) for the highest-ranked degree found in text.

    Uses whole-word regex boundaries so short abbreviations like "me" or "bs"
    don't false-positive-match inside unrelated words (e.g. "microservices",
    "framework"). Dots in abbreviations (e.g. "b.tech") are matched literally.
    """
    cleaned = clean_text(text)
    best = None
    best_rank = -1
    for degree, rank in DEGREES.items():
        pattern = r"(?<![a-z0-9])" + re.escape(degree) + r"(?![a-z0-9])"
        if re.search(pattern, cleaned):
            if rank > best_rank:
                best_rank = rank
                best = degree
    return (best, best_rank) if best else (None, None)


def extract_experience_years(text: str):
    return extract_years_of_experience(text)


def build_profile(text: str) -> dict:
    """Bundle all extracted signals for a piece of text (resume or JD) into one dict."""
    degree, degree_rank = extract_highest_degree(text)
    return {
        "skills": extract_skills(text),
        "degree": degree,
        "degree_rank": degree_rank,
        "experience_years": extract_experience_years(text),
    }
