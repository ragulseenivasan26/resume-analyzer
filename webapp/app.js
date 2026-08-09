/*
 * app.js
 * ------
 * Wires the DOM (index.html) to the analyzer engine (analyzer.js) and to
 * the file-format extractors (docx-parser.js, pdf-parser.js). Pure
 * vanilla JS - no frameworks, no build step, no libraries. Open
 * index.html directly in any modern browser.
 */

(() => {
  const jdFile = document.getElementById("jdFile");
  const jdFileName = document.getElementById("jdFileName");
  const jdText = document.getElementById("jdText");
  const resumeFilesInput = document.getElementById("resumeFiles");
  const resumeFileName = document.getElementById("resumeFileName");
  const resumeList = document.getElementById("resumeList");
  const analyzeBtn = document.getElementById("analyzeBtn");
  const statusMsg = document.getElementById("statusMsg");
  const loadSampleBtn = document.getElementById("loadSampleBtn");
  const resultsSection = document.getElementById("resultsSection");
  const resultsList = document.getElementById("resultsList");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const exportTextBtn = document.getElementById("exportTextBtn");
  const template = document.getElementById("candidateTemplate");

  let jd = null; // { filename, text } | null
  let resumes = []; // { filename, text, error } []
  let lastResults = [];

  function extensionOf(filename) {
    const dot = filename.lastIndexOf(".");
    return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
  }

  // Dispatches to the right built-in extractor based on file extension.
  // Returns plain text, or throws with a user-facing message.
  async function extractTextFromFile(file) {
    const ext = extensionOf(file.name);
    if (ext === "txt") {
      return await file.text();
    }
    if (ext === "docx") {
      return await DocxParser.extractText(file);
    }
    if (ext === "pdf") {
      return await PdfParser.extractText(file);
    }
    throw new Error(`Unsupported file type ".${ext}" — use .txt, .docx, or .pdf`);
  }

  function refreshAnalyzeButton() {
    const ready = jd && jd.text.trim().length > 0 && resumes.some((r) => !r.error);
    analyzeBtn.disabled = !ready;
  }

  function renderResumeList() {
    resumeList.innerHTML = "";
    resumes.forEach((r, idx) => {
      const li = document.createElement("li");
      if (r.error) li.classList.add("file-error");
      const name = document.createElement("span");
      name.textContent = r.error ? `${r.filename} — ${r.error}` : r.filename;
      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-file";
      removeBtn.textContent = "remove";
      removeBtn.addEventListener("click", () => {
        resumes.splice(idx, 1);
        renderResumeList();
        refreshAnalyzeButton();
      });
      li.appendChild(name);
      li.appendChild(removeBtn);
      resumeList.appendChild(li);
    });
  }

  jdFile.addEventListener("change", async () => {
    if (jdFile.files.length === 0) return;
    const file = jdFile.files[0];
    jdFileName.textContent = `Reading ${file.name}...`;
    try {
      const text = await extractTextFromFile(file);
      jd = { filename: file.name, text };
      jdText.value = text;
      jdFileName.textContent = file.name;
    } catch (e) {
      jd = null;
      jdFileName.textContent = `${file.name} — ${e.message}`;
    }
    refreshAnalyzeButton();
  });

  jdText.addEventListener("input", () => {
    jd = { filename: jd?.filename || "(pasted text)", text: jdText.value };
    refreshAnalyzeButton();
  });

  resumeFilesInput.addEventListener("change", async () => {
    const files = Array.from(resumeFilesInput.files);
    resumeFileName.textContent = `Reading ${files.length} file(s)...`;
    for (const file of files) {
      try {
        const text = await extractTextFromFile(file);
        resumes.push({ filename: file.name, text, error: null });
      } catch (e) {
        resumes.push({ filename: file.name, text: "", error: e.message });
      }
    }
    resumeFilesInput.value = "";
    resumeFileName.textContent = `${resumes.length} file(s) chosen`;
    renderResumeList();
    refreshAnalyzeButton();
  });

  loadSampleBtn.addEventListener("click", () => {
    jd = { filename: "job_description.txt (sample)", text: SAMPLE_JD };
    jdText.value = SAMPLE_JD;
    jdFileName.textContent = jd.filename;
    resumes = SAMPLE_RESUMES.map((r) => ({ filename: r.filename, text: r.text, error: null }));
    resumeFileName.textContent = `${resumes.length} file(s) chosen`;
    renderResumeList();
    refreshAnalyzeButton();
    statusMsg.textContent = "Sample data loaded — click Analyze Candidates.";
  });

  analyzeBtn.addEventListener("click", () => {
    statusMsg.textContent = "Analyzing...";
    setTimeout(runAnalysis, 30);
  });

  function runAnalysis() {
    const jdProfile = buildProfile(jd.text);
    const validResumes = resumes.filter((r) => !r.error);

    if (jdProfile.skills.size === 0) {
      statusMsg.textContent =
        "Note: no recognizable skills found in the JD text — scoring will lean on experience/education only.";
    } else {
      statusMsg.textContent = `Analyzed ${validResumes.length} resume(s).`;
    }

    lastResults = validResumes
      .map((r) => ({
        filename: r.filename,
        match: computeMatch(jdProfile, buildProfile(r.text)),
      }))
      .sort((a, b) => b.match.finalScore - a.match.finalScore);

    renderResults(lastResults);
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderResults(results) {
    resultsList.innerHTML = "";
    results.forEach((r, idx) => {
      const node = template.content.cloneNode(true);
      const m = r.match;

      node.querySelector(".result__rank").textContent = idx + 1;
      node.querySelector(".result__filename").textContent = r.filename;
      node.querySelector(".result__verdict").textContent = verdictLabel(m.finalScore);
      node.querySelector(".result__score").textContent = m.finalScore + "%";

      node.querySelector(".skill-value").textContent = m.skillScore + "%";
      node.querySelector(".exp-value").textContent = m.experienceScore + "%";
      node.querySelector(".edu-value").textContent = m.educationScore + "%";
      node.querySelector(".metric__fill--skills").style.width = m.skillScore + "%";
      node.querySelector(".metric__fill--exp").style.width = m.experienceScore + "%";
      node.querySelector(".metric__fill--edu").style.width = m.educationScore + "%";

      node.querySelector(".matched-skills").textContent =
        m.matchedSkills.length ? m.matchedSkills.join(", ") : "None";
      node.querySelector(".missing-skills").textContent =
        m.missingSkills.length ? m.missingSkills.join(", ") : "None";

      node.querySelector(".exp-meta").textContent =
        `Experience — required: ${m.requiredExperienceYears ?? "not specified"}, found: ${m.resumeExperienceYears ?? "not found"}`;
      node.querySelector(".edu-meta").textContent =
        `Education — required: ${m.requiredDegree ?? "not specified"}, found: ${m.resumeDegree ?? "not found"}`;

      resultsList.appendChild(node);
    });
  }

  exportJsonBtn.addEventListener("click", () => {
    const data = lastResults.map((r) => ({ filename: r.filename, ...r.match }));
    downloadFile("resume_analysis_report.json", JSON.stringify(data, null, 2), "application/json");
  });

  exportTextBtn.addEventListener("click", () => {
    const lines = ["INTELLIGENT RESUME ANALYZER - REPORT", "=".repeat(50)];
    lastResults.forEach((r, idx) => {
      const m = r.match;
      lines.push(`\n#${idx + 1} ${r.filename}`);
      lines.push(`Overall Score: ${m.finalScore}% [${verdictLabel(m.finalScore)}]`);
      lines.push(`Skill Match: ${m.skillScore}%`);
      lines.push(`Experience Match: ${m.experienceScore}% (required: ${m.requiredExperienceYears}, found: ${m.resumeExperienceYears})`);
      lines.push(`Education Match: ${m.educationScore}% (required: ${m.requiredDegree}, found: ${m.resumeDegree})`);
      lines.push(`Matched Skills: ${m.matchedSkills.join(", ") || "None"}`);
      lines.push(`Missing Skills: ${m.missingSkills.join(", ") || "None"}`);
    });
    downloadFile("resume_analysis_report.txt", lines.join("\n"), "text/plain");
  });

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  refreshAnalyzeButton();
})();
