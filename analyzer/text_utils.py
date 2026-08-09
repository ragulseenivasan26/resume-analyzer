"""
text_utils.py
-------------
Low-level text processing helpers.

Built ENTIRELY from the Python Standard Library (re, string, collections).
No nltk / spacy / regex-pypi / textblob etc.
"""

import re
import string
from collections import Counter

# A small hand-written stopword list (built-in data, not a library).
STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "so", "of", "in",
    "on", "at", "to", "for", "with", "as", "by", "is", "are", "was",
    "were", "be", "been", "being", "this", "that", "these", "those",
    "it", "its", "i", "you", "he", "she", "we", "they", "them", "his",
    "her", "our", "your", "their", "have", "has", "had", "do", "does",
    "did", "will", "would", "shall", "should", "can", "could", "may",
    "might", "must", "not", "no", "nor", "from", "into", "about",
    "over", "after", "before", "than", "too", "very", "s", "t", "just",
    "up", "down", "out", "off", "again", "further", "here", "there",
    "when", "where", "why", "how", "all", "any", "both", "each", "few",
    "more", "most", "other", "some", "such", "only", "own", "same",
    "also", "etc", "per", "via",
}


def load_text_file(path: str) -> str:
    """Read a plain-text file, tolerant of encoding quirks."""
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def clean_text(text: str) -> str:
    """Lowercase, normalize whitespace, and strip stray punctuation."""
    text = text.lower()
    # keep +, #, ., / because they matter for skills like c++, c#, node.js
    text = re.sub(r"[^a-z0-9\s\+\#\./\-]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def tokenize(text: str) -> list:
    """Split cleaned text into word tokens, dropping stopwords/punctuation-only tokens."""
    cleaned = clean_text(text)
    raw_tokens = cleaned.split(" ")
    tokens = []
    for tok in raw_tokens:
        tok = tok.strip(string.punctuation)
        if not tok:
            continue
        if tok in STOPWORDS:
            continue
        if tok.isdigit():
            continue
        tokens.append(tok)
    return tokens


def word_frequencies(tokens: list) -> Counter:
    """Return a frequency count of tokens."""
    return Counter(tokens)


def find_ngrams(text: str, n: int) -> list:
    """Generate n-word phrases from raw text (used to catch multi-word skills)."""
    words = clean_text(text).split(" ")
    words = [w for w in words if w]
    return [" ".join(words[i:i + n]) for i in range(len(words) - n + 1)]


def extract_years_of_experience(text: str):
    """
    Look for patterns like '3 years', '5+ years of experience', '2-4 years'.
    Returns the maximum number of years mentioned, or None if not found.
    """
    text = text.lower()
    patterns = [
        r"(\d+)\+?\s*-?\s*(?:to)?\s*-?\s*(\d+)?\s*\+?\s*years?",
    ]
    years_found = []
    for pattern in patterns:
        for match in re.finditer(pattern, text):
            for group in match.groups():
                if group:
                    years_found.append(int(group))
    return max(years_found) if years_found else None


def extract_email(text: str):
    match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    return match.group(0) if match else None


def extract_phone(text: str):
    match = re.search(r"(\+?\d{1,3}[-.\s]?)?\d{10}", text)
    return match.group(0) if match else None
