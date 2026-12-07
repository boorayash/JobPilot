# JobPilot — Week 1 Scaffold

This is the starting skeleton for the backend, matching the locked architecture:
React/TS frontend -> FastAPI -> Resume/Job Parser + Career Agent -> deterministic
Matching Engine (weighted score + pgvector similarity) -> PostgreSQL -> Dashboard.

## 1. Start Postgres + pgvector locally

```bash
docker compose up -d
```

This runs Postgres with the pgvector extension enabled automatically (see `db/init.sql`).

## 2. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # defaults already match docker-compose
python -m scripts.create_tables # creates tables from app/models/models.py
uvicorn app.main:app --reload
```

Visit http://localhost:8000/api/health — should return `{"status": "ok"}`.

The first run will download the `all-MiniLM-L6-v2` embedding model (~90MB) —
this happens once and is cached locally.

## 3. Frontend setup (not scaffolded here — run locally)

```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install @tanstack/react-query axios
```

Point API calls at `http://localhost:8000` during dev, and your Render URL in production.

## What's scaffolded vs. what's next (Weeks 3-4 per the plan)

Done:
- Docker Compose for local Postgres+pgvector
- SQLAlchemy models: `Candidate`, `Job`, `MatchResult` (with vector embedding columns)
- Embedding service (`app/services/embeddings.py`) — loads the model once, reuses it
- Deterministic matching service (`app/services/matching.py`) — weighted skill/experience
  scoring, kept completely separate from any LLM call, per the locked architecture
- Health check route + CORS wired for your Vercel frontend origin

Next (Weeks 3-4, Resume & Job Parsing):
- PDF text extraction endpoint (`pypdf` is already in requirements.txt)
- Job description structured-requirement extraction
- Wire parsed candidate/job data into the `Candidate`/`Job` models and call
  `embed_text()` at ingestion time to populate the `embedding` column

## Deployment targets (when ready)

- Frontend -> Vercel
- Backend -> Render (Dockerfile already included)
- Database -> Supabase or Neon (enable the `vector` extension there the same way
  `db/init.sql` does locally: `CREATE EXTENSION IF NOT EXISTS vector;`)
