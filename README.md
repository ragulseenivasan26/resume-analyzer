# Intelligent Resume Analyzer

A lightweight, **dependency-free** tool that compares resumes against a Job
Description (JD) and ranks candidates by how well they match — built
entirely with the Python Standard Library.

## Problem It Solves

Recruiters reviewing large volumes of resumes for a single opening often:
- spend hours manually comparing each resume to the JD,
- risk overlooking qualified candidates due to fatigue/human error,
- rely on paid tools or cloud APIs that aren't accessible to small teams
  or students.

This project provides a simple, offline, script-based alternative: point it
at a JD and a folder of resumes, and it produces a ranked match report.

## Key Constraint

**No external packages, libraries, or third-party APIs are used anywhere
in this project.** All text processing, skill extraction, and scoring
logic is built using only Python's standard library:
`re`, `string`, `collections`, `os`, `json`, `argparse`.

See `requirements.txt` — it's intentionally empty.

## How It Works

1. **Text extraction** (`analyzer/text_utils.py`) — cleans and tokenizes
   raw resume/JD text, removes stopwords, and pulls out signals like
   years of experience, email, and phone number using regex.
2. **Skill & profile extraction** (`analyzer/extractor.py`,
   `analyzer/skills_db.py`) — matches text against a curated list of
   150+ common skills (including multi-word skills like "machine
   learning"), and detects the highest academic degree mentioned.
3. **Scoring** (`analyzer/scorer.py`) — computes a weighted match score:
   - Skill match: 65%
   - Experience match: 20%
   - Education match: 15%
4. **Reporting** (`analyzer/reporter.py`) — prints a ranked, color-free
   console report and can export to JSON or plain text.

## Project Structure

```
resume-analyzer/
├── main.py                    # CLI entry point
├── gui.py                     # Tkinter desktop GUI (standard library only)
├── webapp/                    # Standalone HTML/CSS/JS web frontend
│   ├── index.html
│   ├── style.css
│   ├── analyzer.js            # JS port of the matching engine
│   ├── sample-data.js
│   └── app.js
├── analyzer/
│   ├── __init__.py
│   ├── text_utils.py          # tokenizing, cleaning, regex extraction
│   ├── skills_db.py           # curated skills & degree reference data
│   ├── extractor.py           # builds a structured profile from text
│   ├── scorer.py               # weighted scoring engine
│   └── reporter.py            # console / JSON / text report output
├── sample_data/
│   ├── job_description.txt
│   └── resumes/
│       ├── resume1_strong_match.txt
│       ├── resume2_partial_match.txt
│       └── resume3_weak_match.txt
├── tests/
│   └── test_analyzer.py       # unittest suite (standard library only)
├── requirements.txt            # intentionally empty
└── README.md
```

## Usage

### Option 1: Web Frontend (recommended — no setup at all)

A polished, standalone web UI ("The Screening Desk") lives in `webapp/`.
Just double-click `webapp/index.html` and it opens in your browser —
no Python, no terminal, no install. See `webapp/README.md` for details.
It's built with plain HTML/CSS/JS (no frameworks or CDNs), and the
matching logic is a verified port of the Python engine below.

### Option 2: Desktop GUI (Tkinter)

A simple point-and-click frontend is included, built entirely with
**Tkinter** (part of Python's standard library — no external GUI
framework used).

```bash
python gui.py
```

This opens a window where you can:
1. Browse and select a Job Description `.txt` file.
2. Browse and select a folder of resume `.txt` files.
3. Click **Analyze** to see a ranked results table (score, verdict,
   skill/experience/education breakdown).
4. Click any row to see matched/missing skills in the detail panel.
5. Save the results as a JSON or text report.

### Option 3: Command Line (CLI)

### Compare a single resume against a JD
```bash
python main.py --jd sample_data/job_description.txt \
                --resume sample_data/resumes/resume1_strong_match.txt
```

### Batch mode — rank every resume in a folder
```bash
python main.py --jd sample_data/job_description.txt \
                --resumes-dir sample_data/resumes
```

### Save a report
```bash
python main.py --jd sample_data/job_description.txt \
                --resumes-dir sample_data/resumes \
                --output report.json
# or
python main.py --jd sample_data/job_description.txt \
                --resumes-dir sample_data/resumes \
                --output report.txt
```

### Sample Output
```
#1  resume1_strong_match.txt
    Overall Score      : 93.81%  [STRONG MATCH]
    Skill Match        : 90.48%
    Experience Match   : 100.0%  (required: 3, found: 4)
    Education Match    : 100.0%  (required: b.tech, found: b.tech)
    Matched Skills     : agile, aws, ci/cd, django, docker, flask, git, ...
    Missing Skills     : kubernetes, nosql
```

## Running Tests

```bash
python -m unittest discover -s tests -v
```

## Input Format

- **CLI / Tkinter GUI (`main.py`, `gui.py`)** — plain `.txt` files only.
- **Web frontend (`webapp/`)** — `.txt`, `.docx`, and `.pdf` are all
  supported. DOCX/PDF parsing is **not** done with libraries like
  `python-docx` or `PyPDF2` (that would violate the no-external-dependency
  rule) — instead, `webapp/inflate.js` implements DEFLATE/zlib
  decompression from scratch, and `webapp/docx-parser.js` /
  `webapp/pdf-parser.js` read the ZIP and PDF file formats by hand on
  top of it, using only built-in browser APIs. See `webapp/README.md`
  for details. PDF support is best-effort: it works well for normal
  text-based PDFs, but scanned/image-only PDFs have no embedded text to
  extract.

## Extending

- Add more skills/degrees in `analyzer/skills_db.py`.
- Adjust scoring weights in `analyzer/scorer.py`
  (`SKILL_WEIGHT`, `EXPERIENCE_WEIGHT`, `EDUCATION_WEIGHT`).
- Swap the console reporter for a GUI by building on `analyzer/reporter.py`
  (Tkinter is also part of the standard library, so a GUI is possible
  without breaking the no-dependency rule).

## Requirements

- Python 3.7 or later
- No pip installs required

## License

For educational / assessment use.
