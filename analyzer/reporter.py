"""
reporter.py
-----------
Formats analysis results for human-readable console output and for
saving as JSON/plain-text reports. Uses only json + os + string
formatting from the standard library.
"""

import json
import os


def verdict_label(score: float) -> str:
    if score >= 80:
        return "STRONG MATCH"
    elif score >= 60:
        return "GOOD MATCH"
    elif score >= 40:
        return "PARTIAL MATCH"
    else:
        return "WEAK MATCH"


def print_ranked_report(results: list):
    """
    results: list of dicts, each containing 'filename' and the output of
    scorer.compute_match(), sorted best-first.
    """
    print("\n" + "=" * 70)
    print(" INTELLIGENT RESUME ANALYZER — RANKED RESULTS")
    print("=" * 70)

    for rank, r in enumerate(results, start=1):
        m = r["match"]
        print(f"\n#{rank}  {r['filename']}")
        print(f"    Overall Score      : {m['final_score']}%  [{verdict_label(m['final_score'])}]")
        print(f"    Skill Match        : {m['skill_score']}%")
        print(f"    Experience Match   : {m['experience_score']}%  "
              f"(required: {m['required_experience_years']}, found: {m['resume_experience_years']})")
        print(f"    Education Match    : {m['education_score']}%  "
              f"(required: {m['required_degree']}, found: {m['resume_degree']})")
        matched = ", ".join(m["matched_skills"]) if m["matched_skills"] else "None"
        missing = ", ".join(m["missing_skills"]) if m["missing_skills"] else "None"
        print(f"    Matched Skills     : {matched}")
        print(f"    Missing Skills     : {missing}")

    print("\n" + "=" * 70)
    print(f" {len(results)} resume(s) analyzed.")
    print("=" * 70 + "\n")


def save_json_report(results: list, output_path: str):
    serializable = []
    for r in results:
        serializable.append({"filename": r["filename"], **r["match"]})
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(serializable, f, indent=2)
    print(f"[Saved] JSON report written to: {output_path}")


def save_text_report(results: list, output_path: str):
    lines = []
    lines.append("INTELLIGENT RESUME ANALYZER - REPORT")
    lines.append("=" * 50)
    for rank, r in enumerate(results, start=1):
        m = r["match"]
        lines.append(f"\n#{rank} {r['filename']}")
        lines.append(f"Overall Score: {m['final_score']}% [{verdict_label(m['final_score'])}]")
        lines.append(f"Skill Match: {m['skill_score']}%")
        lines.append(f"Experience Match: {m['experience_score']}% "
                      f"(required: {m['required_experience_years']}, found: {m['resume_experience_years']})")
        lines.append(f"Education Match: {m['education_score']}% "
                      f"(required: {m['required_degree']}, found: {m['resume_degree']})")
        lines.append(f"Matched Skills: {', '.join(m['matched_skills']) or 'None'}")
        lines.append(f"Missing Skills: {', '.join(m['missing_skills']) or 'None'}")
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"[Saved] Text report written to: {output_path}")
