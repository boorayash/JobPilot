"""Seed jobs from public job-board APIs (Remotive, RemoteOK, Arbeitnow).

From backend/ with the venv active:
  python -m scripts.seed_jobs fetch    # downloads + filters listings to data/jobs_raw.json
  python -m scripts.seed_jobs ingest   # parse + embed + insert; safe to re-run
"""
import os
import asyncio
import html
import json
import re
import sys
from pathlib import Path

import httpx
from sqlalchemy import select

from app.core.errors import UnusableDocumentError
from app.db.session import AsyncSessionLocal, engine
from app.models.models import Job
from app.services.embeddings import embed_text
from app.services.job_parser import parse_job

DATA = Path("data/jobs_raw.json")
DATA_ALL = Path("data/jobs_all.json")   # everything fetched; DATA is the trimmed set that ingest uses
LIMITS = {"remotive": 50, "remoteok": 50, "arbeitnow": 50}  # max per source to avoid hitting Groq quota
BUCKETS = [
    ("ml", r"machine learning|\bml\b|\bai\b|data scien|llm"),
    ("data", r"\bdata\b|analytics|analyst"),
    ("devops", r"devops|sre|cloud|platform|infrastructure"),
    ("qa", r"\bqa\b|test"),
    ("mobile", r"mobile|android|\bios\b"),
    ("frontend", r"front-?end|react|vue|angular"),
    ("fullstack", r"full[- ]?stack"),
    ("backend", r"back-?end|python|java\b|node|golang|\.net|ruby|php|rust"),
]
SKIPPED = Path("data/skipped_ids.json")   # permanently unusable postings, so re-runs don't waste Groq quota
HEADERS = {"User-Agent": "JobPilot/1.0 (college project)"}
MAX_CHARS = int(os.getenv("SEED_MAX_CHARS", 4000))   # ~1K tokens of job text
DELAY = int(os.getenv("SEED_DELAY", 15))             # ~4 calls/min, under the 8K tokens/min limit
MAX_PER_RUN = int(os.getenv("SEED_MAX_PER_RUN", 70)) # keeps one run under the 200K tokens/day limit
MAX_CONSEC_FAILS = 3
BACKOFF = 45

TECH_TITLE = re.compile(
    r"\b(engineer|developer|software|devops|sre|backend|back-end|frontend|front-end|full[- ]?stack|"
    r"data|machine learning|ml|ai|python|java|javascript|typescript|react|node|golang|rust|ruby|php|"
    r"qa|cloud|security|architect|programmer|mobile|android|ios|platform|analytics|analyst)\b",
    re.I,
)
NOT_TECH = re.compile(r"sales|marketing|recruit|copywriter|data entry|customer (service|success)|content", re.I)


def html_to_text(s: str) -> str:
    s = re.sub(r"(?i)<(br|/p|/li|/h\d)\s*/?>", "\n", s or "")
    s = re.sub(r"(?i)<li[^>]*>", "- ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"[ \t]+", " ", s)
    return re.sub(r"\n\s*\n+", "\n\n", s).strip()


def looks_english(text: str) -> bool:
    t = f" {text.lower()} "
    return t.count(" the ") + t.count(" and ") + t.count(" with ") >= 5


def _https(*vals):
    """First usable https URL, else None. RemoteOK sends '' when there is no logo."""
    for v in vals:
        if isinstance(v, str) and v.startswith("https://"):
            return v
    return None


def norm(source, ext_id, title, company, desc_html, url, logo=None):
    return {
        "source": source, "ext_id": str(ext_id),
        "title": (title or "").strip(), "company": (company or "").strip(),
        "description": html_to_text(desc_html), "url": url or None,
        "logo_url": logo,
    }


def from_remotive(c: httpx.Client):
    r = c.get("https://remotive.com/api/remote-jobs")
    r.raise_for_status()
    return [norm("remotive", j["id"], j["title"], j["company_name"], j["description"], j["url"],
             _https(j.get("company_logo"), j.get("company_logo_url")))
        for j in r.json()["jobs"]]


def from_remoteok(c: httpx.Client):
    r = c.get("https://remoteok.com/api")
    r.raise_for_status()
    # element 0 is metadata/legal text, not a job
    return [norm("remoteok", j["id"], j["position"], j["company"], j["description"], j.get("url"),
             _https(j.get("logo"), j.get("company_logo")))
        for j in r.json()[1:] if j.get("position")]


def from_arbeitnow(c: httpx.Client, pages: int = 5):
    out = []
    for page in range(1, pages + 1):
        r = c.get("https://www.arbeitnow.com/api/job-board-api", params={"page": page})
        r.raise_for_status()
        data = r.json().get("data", [])
        if not data:
            break
        out += [norm("arbeitnow", j["slug"], j["title"], j["company_name"], j["description"], j["url"])
                for j in data]
    return out


def fetch() -> None:
    all_jobs: dict[str, dict] = {}
    with httpx.Client(timeout=30, headers=HEADERS, follow_redirects=True) as c:
        for name, fn in [("remotive", from_remotive), ("remoteok", from_remoteok), ("arbeitnow", from_arbeitnow)]:
            try:
                jobs = fn(c)
            except Exception as e:
                print(f"{name}: FAILED ({type(e).__name__}: {e})")
                continue
            kept = [
                j for j in jobs
                if j["title"] and j["company"]
                and TECH_TITLE.search(j["title"]) and not NOT_TECH.search(j["title"])
                and len(j["description"]) > 200 and looks_english(j["description"])
            ]
            print(f"{name}: {len(jobs)} fetched, {len(kept)} kept")
            for j in kept:
                all_jobs[f"{j['source']}:{j['ext_id']}"] = j
    DATA_ALL.parent.mkdir(exist_ok=True)
    DATA_ALL.write_text(json.dumps(list(all_jobs.values())))
    print(f"saved {len(all_jobs)} jobs -> {DATA_ALL}")

def bucket(title: str) -> str:
    t = title.lower()
    for name, pat in BUCKETS:
        if re.search(pat, t):
            return name
    return "other"


def trim() -> None:
    items = json.loads(DATA_ALL.read_text())
    seen, uniq = set(), []
    for j in items:                       # same title+company posted for several locations
        k = (j["title"].lower(), j["company"].lower())
        if k not in seen:
            seen.add(k)
            uniq.append(j)

    selected = []
    for src, limit in LIMITS.items():
        groups: dict[str, list] = {}
        for j in uniq:
            if j["source"] == src:
                groups.setdefault(bucket(j["title"]), []).append(j)
        picked = []
        while len(picked) < limit and any(groups.values()):
            for g in groups.values():     # round-robin across role types
                if g and len(picked) < limit:
                    picked.append(g.pop(0))
        selected += picked

    DATA.write_text(json.dumps(selected))
    dist: dict[str, int] = {}
    for j in selected:
        dist[bucket(j["title"])] = dist.get(bucket(j["title"]), 0) + 1
    print(f"{len(uniq)} unique -> {len(selected)} selected -> {DATA}")
    print(dist)

async def ingest() -> None:
    items = json.loads(DATA.read_text())
    skipped_ids: set[str] = set(json.loads(SKIPPED.read_text())) if SKIPPED.exists() else set()
    added = failed = 0
    consec_fails = 0

    async with AsyncSessionLocal() as db:
        for i, j in enumerate(items, 1):
            key = f"{j['source']}:{j['ext_id']}"
            if key in skipped_ids:
                continue

            existing = await db.scalar(
                select(Job).where(Job.title == j["title"], Job.company == j["company"], Job.source == j["source"])
            )
            if existing:
                changed = False
                if not existing.source_url and j["url"]:
                    existing.source_url = j["url"]
                    changed = True
                if not existing.company_logo_url and j.get("logo_url"):
                    existing.company_logo_url = j["logo_url"]
                    changed = True
                if changed:
                    await db.commit()
                continue

            text = f"{j['title']}\n{j['company']}\n\n{j['description']}"[:MAX_CHARS]
            try:
                parsed = parse_job(text)                      # sync, blocking: fine in a script
                vector = embed_text(parsed.embedding_text())
            except UnusableDocumentError as e:
                skipped_ids.add(key)
                SKIPPED.write_text(json.dumps(sorted(skipped_ids)))
                print(f"[{i}/{len(items)}] UNUSABLE {j['title']}: {e}")
                continue
            except Exception as e:
                failed += 1
                consec_fails += 1
                print(f"[{i}/{len(items)}] FAIL {j['title']}: {type(e).__name__}: {e}")
                if consec_fails >= MAX_CONSEC_FAILS:
                    print("Stopping: 3 failures in a row, probably a rate limit. Re-run later.")
                    break
                await asyncio.sleep(BACKOFF)
                continue

            db.add(Job(
                title=j["title"],
                company=j["company"],
                source=j["source"],
                source_url=j["url"],
                company_logo_url=j.get("logo_url"),
                raw_description=text,
                parsed_requirements=parsed.model_dump(),
                embedding=vector,
                owner_id=None,
            ))
            await db.commit()
            added += 1
            consec_fails = 0
            print(f"[{i}/{len(items)}] OK {j['title']} ({j['company']}) [{j['source']}]")
            if added >= MAX_PER_RUN:
                print(f"Reached MAX_PER_RUN={MAX_PER_RUN}. Re-run to continue.")
                break
            await asyncio.sleep(DELAY)

    await engine.dispose()
    print(f"done: {added} added, {failed} failed (re-run to retry those)")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "fetch":
        fetch()
    elif cmd == "ingest":
        asyncio.run(ingest())
    elif cmd == "trim":
        trim()
    else:
        print(__doc__)