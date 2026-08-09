#!/usr/bin/env python3
"""
Intelligent Resume Analyzer
============================
CLI entry point.

Usage
-----
Compare a single resume against a JD:
    python main.py --jd sample_data/job_description.txt --resume sample_data/resumes/resume1.txt

Batch mode - rank every resume in a folder against one JD:
    python main.py --jd sample_data/job_description.txt --resumes-dir sample_data/resumes

Save a report:
    python main.py --jd sample_data/job_description.txt --resumes-dir sample_data/resumes --output report.json
    python main.py --jd sample_data/job_description.txt --resumes-dir sample_data/resumes --output report.txt

Only Python's standard library is used (argparse, os, json, re, string,
collections) - no third-party packages or APIs, per project constraints.
"""

import argparse
import os
import sys

from analyzer.text_utils import load_text_file
from analyzer.extractor import build_profile
from analyzer.scorer import compute_match
from analyzer.reporter import print_ranked_report, save_json_report, save_text_report


def analyze_one(jd_profile, resume_path):
    resume_text = load_text_file(resume_path)
    resume_profile = build_profile(resume_text)
    match = compute_match(jd_profile, resume_profile)
    return {"filename": os.path.basename(resume_path), "match": match}


def main():
    parser = argparse.ArgumentParser(
        description="Intelligent Resume Analyzer - match resumes against a job description "
                    "using only Python's standard library."
    )
    parser.add_argument("--jd", required=True, help="Path to the job description .txt file")
    parser.add_argument("--resume", help="Path to a single resume .txt file")
    parser.add_argument("--resumes-dir", help="Path to a folder of resume .txt files (batch mode)")
    parser.add_argument("--output", help="Optional path to save report as .json or .txt")

    args = parser.parse_args()

    if not args.resume and not args.resumes_dir:
        parser.error("Provide either --resume <file> or --resumes-dir <folder>")

    if not os.path.isfile(args.jd):
        print(f"Error: JD file not found: {args.jd}")
        sys.exit(1)

    jd_text = load_text_file(args.jd)
    jd_profile = build_profile(jd_text)

    if not jd_profile["skills"]:
        print("Warning: No recognizable skills were detected in the JD. "
              "Consider adding more explicit skill keywords, or extend skills_db.py.\n")

    results = []

    if args.resume:
        if not os.path.isfile(args.resume):
            print(f"Error: Resume file not found: {args.resume}")
            sys.exit(1)
        results.append(analyze_one(jd_profile, args.resume))

    if args.resumes_dir:
        if not os.path.isdir(args.resumes_dir):
            print(f"Error: Resumes directory not found: {args.resumes_dir}")
            sys.exit(1)
        resume_files = sorted(
            f for f in os.listdir(args.resumes_dir) if f.lower().endswith(".txt")
        )
        if not resume_files:
            print(f"Error: No .txt resumes found in {args.resumes_dir}")
            sys.exit(1)
        for fname in resume_files:
            path = os.path.join(args.resumes_dir, fname)
            results.append(analyze_one(jd_profile, path))

    # Rank best-first
    results.sort(key=lambda r: r["match"]["final_score"], reverse=True)

    print_ranked_report(results)

    if args.output:
        if args.output.lower().endswith(".json"):
            save_json_report(results, args.output)
        else:
            save_text_report(results, args.output)


if __name__ == "__main__":
    main()
