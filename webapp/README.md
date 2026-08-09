# Web Frontend

A standalone web interface for the Resume Analyzer. Runs **entirely in
your browser** — no server, no Python, no internet connection, nothing
uploaded anywhere.

## How to run it

1. Open the `webapp` folder.
2. Double-click **`index.html`** — it opens directly in your default
   browser (Chrome, Edge, Firefox all work).

That's it. No installation, no terminal.

## How to use it

1. **Job Description** — choose a `.txt`, `.docx`, or `.pdf` file, or
   expand "Or paste job description text instead" and paste it directly.
2. **Resumes** — choose one or more `.txt` / `.docx` / `.pdf` files
   (multi-select supported).
3. Or click **Use sample data** to try it instantly with the bundled
   example JD + resumes.
4. Click **Analyze Candidates**.
5. Each candidate appears as a ranked card: overall score, a verdict
   (STRONG / GOOD / PARTIAL / WEAK MATCH), a skill / experience /
   education breakdown, and matched vs. missing skills.
6. Click **Export JSON** or **Export Text** to download the report.

## File format support

| Format | How it's read |
|---|---|
| `.txt` | Native `File.text()` |
| `.docx` | Own ZIP reader + own DEFLATE decoder (`inflate.js`) unpack `word/document.xml`, then the browser's built-in `DOMParser` reads the text runs. |
| `.pdf` | Own PDF object/stream scanner decompresses `FlateDecode` streams (same `inflate.js`) and pulls text out of the `Tj` / `TJ` text-showing operators. **Best-effort**: works well for normal text-based PDFs (e.g. exported from Word/Google Docs); scanned/image-only PDFs have no embedded text to extract, and the app will say so rather than fail silently. |

## Why this still meets the "no external packages" rule

This frontend is built with plain **HTML5**, **CSS3**, and plain
**JavaScript** — no frameworks, no npm packages, no CDNs, no third-party
APIs. That includes the DOCX/PDF support: `inflate.js` is a DEFLATE/zlib
decompressor written from scratch (RFC 1951 / RFC 1950), and
`docx-parser.js` / `pdf-parser.js` implement the ZIP and PDF file
formats by hand on top of it. The only things borrowed from the
platform are truly built-in browser APIs (`DataView`, `Uint8Array`,
`TextDecoder`, `DOMParser`) — the same category as `re`/`zipfile` in
the Python standard library.

`webapp/analyzer.js` is a direct port of the Python matching logic in
`analyzer/` (same skills database, same scoring weights, same regex
patterns) — verified to produce identical scores on the sample data.

## Files

```
webapp/
├── index.html         # page structure
├── style.css           # visual design
├── inflate.js          # from-scratch DEFLATE/zlib decompressor
├── docx-parser.js       # .docx -> plain text (ZIP + XML, no libraries)
├── pdf-parser.js        # .pdf -> plain text (best-effort, no libraries)
├── analyzer.js          # matching engine (ported from analyzer/*.py)
├── sample-data.js        # embedded sample JD + resumes for the demo button
└── app.js               # UI wiring (file uploads, rendering, export)
```
