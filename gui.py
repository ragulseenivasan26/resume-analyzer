#!/usr/bin/env python3
"""
gui.py
------
Simple desktop frontend for the Intelligent Resume Analyzer.

Built entirely with Tkinter (part of Python's standard library) -
no external GUI frameworks (PyQt, Kivy, etc.) are used, keeping the
project fully compliant with the "no external packages" constraint.

Run with:
    python gui.py
"""

import os
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

from analyzer.text_utils import load_text_file
from analyzer.extractor import build_profile
from analyzer.scorer import compute_match
from analyzer.reporter import verdict_label, save_json_report, save_text_report


class ResumeAnalyzerApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Intelligent Resume Analyzer")
        self.root.geometry("900x600")
        self.root.minsize(760, 480)

        self.jd_path = tk.StringVar()
        self.resumes_dir = tk.StringVar()
        self.results = []  # populated after Analyze

        self._build_layout()

    # ---------- UI construction ----------

    def _build_layout(self):
        pad = {"padx": 10, "pady": 6}

        # --- Top: file selection area ---
        top = ttk.Frame(self.root)
        top.pack(fill="x", **pad)

        ttk.Label(top, text="Job Description (.txt):", width=22).grid(row=0, column=0, sticky="w")
        ttk.Entry(top, textvariable=self.jd_path).grid(row=0, column=1, sticky="ew")
        ttk.Button(top, text="Browse...", command=self.browse_jd).grid(row=0, column=2, padx=5)

        ttk.Label(top, text="Resumes Folder:", width=22).grid(row=1, column=0, sticky="w", pady=(8, 0))
        ttk.Entry(top, textvariable=self.resumes_dir).grid(row=1, column=1, sticky="ew", pady=(8, 0))
        ttk.Button(top, text="Browse...", command=self.browse_resumes_dir).grid(row=1, column=2, padx=5, pady=(8, 0))

        top.columnconfigure(1, weight=1)

        # --- Action buttons ---
        actions = ttk.Frame(self.root)
        actions.pack(fill="x", **pad)
        ttk.Button(actions, text="Analyze", command=self.run_analysis).pack(side="left")
        ttk.Button(actions, text="Save JSON Report", command=self.save_json).pack(side="left", padx=8)
        ttk.Button(actions, text="Save Text Report", command=self.save_text).pack(side="left")

        # --- Results table ---
        table_frame = ttk.Frame(self.root)
        table_frame.pack(fill="both", expand=True, **pad)

        columns = ("rank", "filename", "score", "verdict", "skills", "experience", "education")
        self.tree = ttk.Treeview(table_frame, columns=columns, show="headings", selectmode="browse")
        headings = {
            "rank": "Rank", "filename": "Resume", "score": "Score",
            "verdict": "Verdict", "skills": "Skill %", "experience": "Exp %",
            "education": "Edu %",
        }
        widths = {
            "rank": 50, "filename": 220, "score": 70, "verdict": 120,
            "skills": 70, "experience": 70, "education": 70,
        }
        for col in columns:
            self.tree.heading(col, text=headings[col])
            self.tree.column(col, width=widths[col], anchor="center" if col != "filename" else "w")

        vsb = ttk.Scrollbar(table_frame, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=vsb.set)
        self.tree.pack(side="left", fill="both", expand=True)
        vsb.pack(side="right", fill="y")

        self.tree.bind("<<TreeviewSelect>>", self.show_detail)

        # --- Detail panel ---
        detail_frame = ttk.LabelFrame(self.root, text="Details")
        detail_frame.pack(fill="both", expand=False, **pad)
        self.detail_text = tk.Text(detail_frame, height=8, wrap="word")
        self.detail_text.pack(fill="both", expand=True, padx=5, pady=5)
        self.detail_text.configure(state="disabled")

        # --- Status bar ---
        self.status_var = tk.StringVar(value="Ready.")
        status = ttk.Label(self.root, textvariable=self.status_var, relief="sunken", anchor="w")
        status.pack(fill="x", side="bottom")

    # ---------- Actions ----------

    def browse_jd(self):
        path = filedialog.askopenfilename(
            title="Select Job Description", filetypes=[("Text files", "*.txt")]
        )
        if path:
            self.jd_path.set(path)

    def browse_resumes_dir(self):
        path = filedialog.askdirectory(title="Select Resumes Folder")
        if path:
            self.resumes_dir.set(path)

    def run_analysis(self):
        jd_file = self.jd_path.get().strip()
        resumes_folder = self.resumes_dir.get().strip()

        if not jd_file or not os.path.isfile(jd_file):
            messagebox.showerror("Error", "Please select a valid Job Description .txt file.")
            return
        if not resumes_folder or not os.path.isdir(resumes_folder):
            messagebox.showerror("Error", "Please select a valid resumes folder.")
            return

        resume_files = sorted(
            f for f in os.listdir(resumes_folder) if f.lower().endswith(".txt")
        )
        if not resume_files:
            messagebox.showwarning("No Resumes", "No .txt resumes found in that folder.")
            return

        self.status_var.set("Analyzing...")
        self.root.update_idletasks()

        jd_text = load_text_file(jd_file)
        jd_profile = build_profile(jd_text)

        results = []
        for fname in resume_files:
            path = os.path.join(resumes_folder, fname)
            resume_text = load_text_file(path)
            resume_profile = build_profile(resume_text)
            match = compute_match(jd_profile, resume_profile)
            results.append({"filename": fname, "match": match})

        results.sort(key=lambda r: r["match"]["final_score"], reverse=True)
        self.results = results

        self._populate_table(results)
        self.status_var.set(f"Analyzed {len(results)} resume(s) against '{os.path.basename(jd_file)}'.")

    def _populate_table(self, results):
        for row in self.tree.get_children():
            self.tree.delete(row)
        for rank, r in enumerate(results, start=1):
            m = r["match"]
            self.tree.insert(
                "", "end", iid=str(rank - 1),
                values=(
                    rank, r["filename"], f"{m['final_score']}%",
                    verdict_label(m["final_score"]),
                    f"{m['skill_score']}%", f"{m['experience_score']}%",
                    f"{m['education_score']}%",
                ),
            )

    def show_detail(self, event=None):
        selection = self.tree.selection()
        if not selection:
            return
        idx = int(selection[0])
        r = self.results[idx]
        m = r["match"]
        matched = ", ".join(m["matched_skills"]) or "None"
        missing = ", ".join(m["missing_skills"]) or "None"
        text = (
            f"File: {r['filename']}\n"
            f"Overall Score: {m['final_score']}% ({verdict_label(m['final_score'])})\n\n"
            f"Matched Skills: {matched}\n\n"
            f"Missing Skills: {missing}\n\n"
            f"Experience - required: {m['required_experience_years']}, "
            f"found: {m['resume_experience_years']}\n"
            f"Education - required: {m['required_degree']}, found: {m['resume_degree']}"
        )
        self.detail_text.configure(state="normal")
        self.detail_text.delete("1.0", "end")
        self.detail_text.insert("1.0", text)
        self.detail_text.configure(state="disabled")

    def save_json(self):
        if not self.results:
            messagebox.showwarning("No Results", "Run Analyze first.")
            return
        path = filedialog.asksaveasfilename(defaultextension=".json", filetypes=[("JSON", "*.json")])
        if path:
            save_json_report(self.results, path)
            messagebox.showinfo("Saved", f"Report saved to:\n{path}")

    def save_text(self):
        if not self.results:
            messagebox.showwarning("No Results", "Run Analyze first.")
            return
        path = filedialog.asksaveasfilename(defaultextension=".txt", filetypes=[("Text", "*.txt")])
        if path:
            save_text_report(self.results, path)
            messagebox.showinfo("Saved", f"Report saved to:\n{path}")


def main():
    root = tk.Tk()
    app = ResumeAnalyzerApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
