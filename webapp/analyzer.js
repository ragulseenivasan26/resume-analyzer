/*
 * analyzer.js
 * -----------
 * Pure vanilla JavaScript port of the Python analyzer logic
 * (skills_db.py, text_utils.py, extractor.py, scorer.py).
 *
 * No frameworks, no npm packages, no CDNs - runs entirely in the
 * browser using only built-in JS (RegExp, Set, Map, Array, String).
 */

// ---------------------------------------------------------------
// Reference data (mirrors analyzer/skills_db.py)
// ---------------------------------------------------------------

const SKILLS_DB = new Set([
  "python", "java", "c++", "c", "c#", "javascript", "typescript", "go",
  "golang", "rust", "ruby", "php", "swift", "kotlin", "scala", "r",
  "matlab", "perl", "shell scripting", "bash",

  "html", "css", "react", "reactjs", "angular", "vue", "vuejs", "next.js",
  "nextjs", "redux", "bootstrap", "tailwind", "jquery", "webpack",

  "node.js", "nodejs", "express.js", "django", "flask", "fastapi",
  "spring", "spring boot", "asp.net", ".net", "laravel", "rails",

  "sql", "mysql", "postgresql", "postgres", "mongodb", "sqlite",
  "oracle", "redis", "cassandra", "dynamodb", "elasticsearch",
  "nosql", "database design", "data modeling",

  "aws", "azure", "gcp", "google cloud", "docker", "kubernetes", "k8s",
  "jenkins", "ci/cd", "terraform", "ansible", "linux", "git", "github",
  "gitlab", "devops", "microservices", "serverless",

  "machine learning", "deep learning", "artificial intelligence", "ai",
  "data science", "data analysis", "data visualization", "pandas",
  "numpy", "scikit-learn", "sklearn", "tensorflow", "pytorch", "keras",
  "nlp", "natural language processing", "computer vision", "opencv",
  "statistics", "big data", "spark", "hadoop", "power bi", "tableau",
  "excel", "etl",

  "android", "ios", "flutter", "react native", "swiftui",

  "selenium", "junit", "pytest", "unit testing", "test automation",
  "manual testing", "qa",

  "agile", "scrum", "kanban", "jira", "project management",
  "leadership", "communication", "teamwork", "problem solving",
  "critical thinking", "time management", "stakeholder management",

  "figma", "adobe xd", "photoshop", "illustrator", "ui/ux",
  "ui design", "ux design", "wireframing",

  "business analysis", "digital marketing", "seo", "content writing",
  "salesforce", "sap", "erp", "crm", "financial modeling",
  "accounting", "marketing strategy",

  "networking", "cybersecurity", "penetration testing", "firewall",
  "network security", "cryptography",

  "oop", "object oriented programming", "data structures",
  "algorithms", "system design", "rest api", "restful api",
  "api development", "graphql",
]);

const DEGREES = new Map([
  ["phd", 4], ["ph.d", 4], ["doctorate", 4],
  ["m.tech", 3], ["mtech", 3], ["m.e", 3], ["me", 3], ["master", 3],
  ["masters", 3], ["mba", 3], ["m.sc", 3], ["msc", 3], ["m.s", 3], ["ms", 3],
  ["b.tech", 2], ["btech", 2], ["b.e", 2], ["be", 2], ["bachelor", 2],
  ["bachelors", 2], ["b.sc", 2], ["bsc", 2], ["b.s", 2], ["bs", 2], ["bca", 2],
  ["mca", 3], ["diploma", 1],
]);

const STOPWORDS = new Set([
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
]);

// ---------------------------------------------------------------
// Text utilities (mirrors analyzer/text_utils.py)
// ---------------------------------------------------------------

function cleanText(text) {
  text = text.toLowerCase();
  text = text.replace(/[^a-z0-9\s+#./-]/g, " ");
  text = text.replace(/\s+/g, " ").trim();
  return text;
}

function findNgrams(text, n) {
  const words = cleanText(text).split(" ").filter(Boolean);
  const grams = [];
  for (let i = 0; i <= words.length - n; i++) {
    grams.push(words.slice(i, i + n).join(" "));
  }
  return grams;
}

function extractYearsOfExperience(text) {
  text = text.toLowerCase();
  const pattern = /(\d+)\+?\s*-?\s*(?:to)?\s*-?\s*(\d+)?\s*\+?\s*years?/g;
  let match;
  const years = [];
  while ((match = pattern.exec(text)) !== null) {
    if (match[1]) years.push(parseInt(match[1], 10));
    if (match[2]) years.push(parseInt(match[2], 10));
  }
  return years.length ? Math.max(...years) : null;
}

// ---------------------------------------------------------------
// Extraction (mirrors analyzer/extractor.py)
// ---------------------------------------------------------------

function extractSkills(text) {
  const cleaned = cleanText(text);
  const found = new Set();

  for (const word of cleaned.split(" ")) {
    if (SKILLS_DB.has(word)) found.add(word);
  }
  for (const n of [2, 3]) {
    for (const phrase of findNgrams(text, n)) {
      if (SKILLS_DB.has(phrase)) found.add(phrase);
    }
  }
  return found;
}

function extractHighestDegree(text) {
  const cleaned = cleanText(text);
  let best = null;
  let bestRank = -1;
  for (const [degree, rank] of DEGREES.entries()) {
    const escaped = degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`);
    if (pattern.test(cleaned)) {
      if (rank > bestRank) {
        bestRank = rank;
        best = degree;
      }
    }
  }
  return best ? { degree: best, rank: bestRank } : { degree: null, rank: null };
}

function buildProfile(text) {
  const { degree, rank } = extractHighestDegree(text);
  return {
    skills: extractSkills(text),
    degree,
    degreeRank: rank,
    experienceYears: extractYearsOfExperience(text),
  };
}

// ---------------------------------------------------------------
// Scoring (mirrors analyzer/scorer.py)
// ---------------------------------------------------------------

const SKILL_WEIGHT = 0.65;
const EXPERIENCE_WEIGHT = 0.20;
const EDUCATION_WEIGHT = 0.15;

function setIntersection(a, b) {
  return new Set([...a].filter((x) => b.has(x)));
}
function setDifference(a, b) {
  return new Set([...a].filter((x) => !b.has(x)));
}

function scoreSkills(jdSkills, resumeSkills) {
  if (jdSkills.size === 0) return { score: 100, matched: new Set(), missing: new Set() };
  const matched = setIntersection(jdSkills, resumeSkills);
  const missing = setDifference(jdSkills, resumeSkills);
  const score = Math.round((matched.size / jdSkills.size) * 10000) / 100;
  return { score, matched, missing };
}

function scoreExperience(jdYears, resumeYears) {
  if (jdYears === null) return 100;
  if (resumeYears === null) return 0;
  if (resumeYears >= jdYears) return 100;
  return Math.round((resumeYears / jdYears) * 10000) / 100;
}

function scoreEducation(jdRank, resumeRank) {
  if (jdRank === null) return 100;
  if (resumeRank === null) return 0;
  if (resumeRank >= jdRank) return 100;
  return Math.round((resumeRank / jdRank) * 10000) / 100;
}

function computeMatch(jdProfile, resumeProfile) {
  const { score: skillScore, matched, missing } = scoreSkills(jdProfile.skills, resumeProfile.skills);
  const expScore = scoreExperience(jdProfile.experienceYears, resumeProfile.experienceYears);
  const eduScore = scoreEducation(jdProfile.degreeRank, resumeProfile.degreeRank);

  const finalScore = Math.round(
    (skillScore * SKILL_WEIGHT + expScore * EXPERIENCE_WEIGHT + eduScore * EDUCATION_WEIGHT) * 100
  ) / 100;

  return {
    finalScore,
    skillScore,
    experienceScore: expScore,
    educationScore: eduScore,
    matchedSkills: [...matched].sort(),
    missingSkills: [...missing].sort(),
    resumeExperienceYears: resumeProfile.experienceYears,
    requiredExperienceYears: jdProfile.experienceYears,
    resumeDegree: resumeProfile.degree,
    requiredDegree: jdProfile.degree,
  };
}

function verdictLabel(score) {
  if (score >= 80) return "STRONG MATCH";
  if (score >= 60) return "GOOD MATCH";
  if (score >= 40) return "PARTIAL MATCH";
  return "WEAK MATCH";
}

function verdictClass(score) {
  if (score >= 80) return "stamp-green";
  if (score >= 60) return "stamp-teal";
  if (score >= 40) return "stamp-gold";
  return "stamp-red";
}
