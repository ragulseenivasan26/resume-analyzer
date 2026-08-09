"""
skills_db.py
------------
A hand-curated reference list of common technical & professional skills.

This is plain Python data (a set of strings) bundled with our own source
code - NOT a third-party library or API. It lets the analyzer recognize
multi-word skills (e.g. "machine learning", "power bi") that simple
whitespace tokenization would otherwise break apart.

Feel free to extend this list for your own domain (e.g. add "cad",
"autocad", "sap fico" for a non-software role).
"""

SKILLS_DB = {
    # Programming languages
    "python", "java", "c++", "c", "c#", "javascript", "typescript", "go",
    "golang", "rust", "ruby", "php", "swift", "kotlin", "scala", "r",
    "matlab", "perl", "shell scripting", "bash",

    # Web / frontend
    "html", "css", "react", "reactjs", "angular", "vue", "vuejs", "next.js",
    "nextjs", "redux", "bootstrap", "tailwind", "jquery", "webpack",

    # Backend / frameworks
    "node.js", "nodejs", "express.js", "django", "flask", "fastapi",
    "spring", "spring boot", "asp.net", ".net", "laravel", "rails",

    # Databases
    "sql", "mysql", "postgresql", "postgres", "mongodb", "sqlite",
    "oracle", "redis", "cassandra", "dynamodb", "elasticsearch",
    "nosql", "database design", "data modeling",

    # Cloud / DevOps
    "aws", "azure", "gcp", "google cloud", "docker", "kubernetes", "k8s",
    "jenkins", "ci/cd", "terraform", "ansible", "linux", "git", "github",
    "gitlab", "devops", "microservices", "serverless",

    # Data science / AI
    "machine learning", "deep learning", "artificial intelligence", "ai",
    "data science", "data analysis", "data visualization", "pandas",
    "numpy", "scikit-learn", "sklearn", "tensorflow", "pytorch", "keras",
    "nlp", "natural language processing", "computer vision", "opencv",
    "statistics", "big data", "spark", "hadoop", "power bi", "tableau",
    "excel", "etl",

    # Mobile
    "android", "ios", "flutter", "react native", "swiftui",

    # Testing / QA
    "selenium", "junit", "pytest", "unit testing", "test automation",
    "manual testing", "qa",

    # Project management / soft skills
    "agile", "scrum", "kanban", "jira", "project management",
    "leadership", "communication", "teamwork", "problem solving",
    "critical thinking", "time management", "stakeholder management",

    # Design
    "figma", "adobe xd", "photoshop", "illustrator", "ui/ux",
    "ui design", "ux design", "wireframing",

    # Business / analytics
    "business analysis", "digital marketing", "seo", "content writing",
    "salesforce", "sap", "erp", "crm", "financial modeling",
    "accounting", "marketing strategy",

    # Networking / security
    "networking", "cybersecurity", "penetration testing", "firewall",
    "network security", "cryptography",

    # OOP / general CS
    "oop", "object oriented programming", "data structures",
    "algorithms", "system design", "rest api", "restful api",
    "api development", "graphql",
}

# Common academic degrees, used for education-requirement matching.
# Ordered roughly by seniority so we can compare levels if needed.
DEGREES = {
    "phd": 4, "ph.d": 4, "doctorate": 4,
    "m.tech": 3, "mtech": 3, "m.e": 3, "me": 3, "master": 3,
    "masters": 3, "mba": 3, "m.sc": 3, "msc": 3, "m.s": 3, "ms": 3,
    "b.tech": 2, "btech": 2, "b.e": 2, "be": 2, "bachelor": 2,
    "bachelors": 2, "b.sc": 2, "bsc": 2, "b.s": 2, "bs": 2, "bca": 2,
    "mca": 3, "diploma": 1,
}
