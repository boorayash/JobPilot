import re

MAX_SKILL_LEN = 60   # longer than this is a sentence, not a skill name
MAX_SKILLS = 80

# canonical display name -> variants (written in the stripped, lowercase form _key() produces)
_CANONICAL_SKILLS = {
    "JavaScript": ["js", "javascript"],
    "TypeScript": ["ts", "typescript"],
    "Node.js": ["node", "nodejs"],
    "React": ["react", "reactjs"],
    "Next.js": ["nextjs"],
    "Vue.js": ["vue", "vuejs"],
    "Express.js": ["express", "expressjs"],
    "PostgreSQL": ["postgres", "postgresql"],
    "MongoDB": ["mongo", "mongodb"],
    "Kubernetes": ["k8s", "kubernetes"],
    "AWS": ["aws", "amazonwebservices"],
    "GCP": ["gcp", "googlecloud", "googlecloudplatform"],
    "Python": ["python", "python3"],
    "C++": ["cpp"],
    "Go": ["golang"],
    ".NET": ["net", "dotnet"],
    "REST APIs": ["rest", "restful", "restapi", "restapis", "restfulapi", "restfulapis"],
    "CI/CD": ["cicd", "ci/cd"],
    "Machine Learning": ["ml", "machinelearning"],
    "LLMs": ["llm", "llms", "largelanguagemodel", "largelanguagemodels"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3"],
    "Tailwind CSS": ["tailwind", "tailwindcss"],
    "Socket.IO": ["socketio"],
}

_ALIASES = {
    variant: canonical
    for canonical, variants in _CANONICAL_SKILLS.items()
    for variant in variants
}

_KEY_STRIP = re.compile(r"[\s\-_.]+")


def _key(raw: str) -> str:
    # "Node.js", "node js", "NODE-JS" all become "nodejs"
    return _KEY_STRIP.sub("", raw.lower())


def normalize_skill(raw: str) -> str | None:
    cleaned = " ".join(raw.split())
    if not cleaned or len(cleaned) > MAX_SKILL_LEN:
        return None
    return _ALIASES.get(_key(cleaned), cleaned)


def normalize_skills(items: list) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        if not isinstance(item, str):
            continue
        skill = normalize_skill(item)
        if skill is None or skill.lower() in seen:
            continue
        seen.add(skill.lower())
        result.append(skill)
        if len(result) >= MAX_SKILLS:
            break
    return result