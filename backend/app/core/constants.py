# Fixed list for now — becomes a proper table once the scraper needs
# per-role search-term mapping (e.g. "Backend Engineer" -> multiple
# search query variants). See jobpilot project notes for that trigger point.
PREDEFINED_ROLES = [
    "Software Engineer",
    "Backend Engineer",
    "Frontend Engineer",
    "Full-Stack Developer",
    "SDE",
    "AI/ML Engineer",
    "DevOps Engineer",
    "Mobile App Developer",
    "QA Engineer",
    "Data Analyst",
]

# Lowercase title-matching keywords used when filtering the job pool by User.preferred_roles
# before jobs carry a normalized role tag column.
ROLE_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Software Engineer": ("software engineer", "software developer", "swe"),
    "Backend Engineer": ("backend", "back-end", "back end", "api engineer"),
    "Frontend Engineer": ("frontend", "front-end", "front end", "ui engineer"),
    "Full-Stack Developer": ("full-stack", "full stack", "fullstack"),
    "SDE": ("sde", "software development engineer"),
    "AI/ML Engineer": ("ai", "ml", "machine learning", "deep learning", "nlp", "llm"),
    "DevOps Engineer": ("devops", "sre", "site reliability", "platform engineer", "cloud engineer"),
    "Mobile App Developer": ("mobile", "android", "ios", "flutter", "react native"),
    "QA Engineer": ("qa", "quality assurance", "test engineer", "sdet"),
    "Data Analyst": ("data analyst", "analytics", "business intelligence", "bi analyst"),
}

MAX_RESUMES_PER_USER = 10