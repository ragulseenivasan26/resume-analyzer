"""
test_analyzer.py
-----------------
Basic unit tests using Python's built-in `unittest` module only.

Run with:
    python -m unittest discover -s tests
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from analyzer.text_utils import tokenize, extract_years_of_experience, clean_text
from analyzer.extractor import extract_skills, extract_highest_degree, build_profile
from analyzer.scorer import compute_match


class TestTextUtils(unittest.TestCase):
    def test_tokenize_removes_stopwords(self):
        tokens = tokenize("This is a test of the analyzer")
        self.assertNotIn("is", tokens)
        self.assertNotIn("the", tokens)
        self.assertIn("test", tokens)
        self.assertIn("analyzer", tokens)

    def test_extract_years_simple(self):
        self.assertEqual(extract_years_of_experience("5 years of experience"), 5)

    def test_extract_years_plus(self):
        self.assertEqual(extract_years_of_experience("3+ years required"), 3)

    def test_extract_years_none(self):
        self.assertIsNone(extract_years_of_experience("no experience mentioned here"))

    def test_clean_text_keeps_tech_punctuation(self):
        cleaned = clean_text("Skilled in C++ and Node.js")
        self.assertIn("c++", cleaned)
        self.assertIn("node.js", cleaned)


class TestExtractor(unittest.TestCase):
    def test_extract_single_word_skill(self):
        skills = extract_skills("I know Python and SQL very well")
        self.assertIn("python", skills)
        self.assertIn("sql", skills)

    def test_extract_multiword_skill(self):
        skills = extract_skills("Experience with machine learning and power bi")
        self.assertIn("machine learning", skills)
        self.assertIn("power bi", skills)

    def test_degree_whole_word_match_only(self):
        # regression test for the "me"/"microservices" false-positive bug
        degree, rank = extract_highest_degree("Worked on microservices and a framework")
        self.assertIsNone(degree)

    def test_degree_detects_btech(self):
        degree, rank = extract_highest_degree("B.Tech in Computer Science")
        self.assertEqual(degree, "b.tech")
        self.assertEqual(rank, 2)

    def test_degree_picks_highest_rank(self):
        degree, rank = extract_highest_degree("I have a Bachelor's and a Master's degree")
        self.assertEqual(degree, "master")
        self.assertEqual(rank, 3)


class TestScorer(unittest.TestCase):
    def test_perfect_match_scores_100(self):
        jd_profile = build_profile("Requires Python, SQL. 3+ years. B.Tech required.")
        resume_profile = build_profile(
            "5 years experience. B.Tech degree. Skilled in Python and SQL."
        )
        result = compute_match(jd_profile, resume_profile)
        self.assertEqual(result["final_score"], 100.0)

    def test_missing_all_skills_scores_low_skill_component(self):
        jd_profile = build_profile("Requires Python and Docker")
        resume_profile = build_profile("Experienced in Excel and Photoshop")
        result = compute_match(jd_profile, resume_profile)
        self.assertEqual(result["skill_score"], 0.0)

    def test_no_jd_requirements_gives_full_marks_for_that_component(self):
        jd_profile = build_profile("We need a great communicator with strong teamwork")
        resume_profile = build_profile("I have good communication and teamwork skills")
        result = compute_match(jd_profile, resume_profile)
        # No years/degree mentioned in JD -> those components should be 100
        self.assertEqual(result["experience_score"], 100.0)
        self.assertEqual(result["education_score"], 100.0)


if __name__ == "__main__":
    unittest.main()
