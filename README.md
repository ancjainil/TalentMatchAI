# TalentMatchAI

AI copilot for applicants: paste your resume + JD, get a structured fit analysis, tailored bullets, cover note, skill heatmap, and (optionally) a ranked job list with links/export.

## Stack
- Backend: FastAPI · LangChain · LangGraph · OpenAI embeddings · Supabase pgvector (optional for citations)
- Frontend: Next.js (App Router, TypeScript) · Tailwind · Heroicons

## Key features
- Fit analysis: summary, insights, semantic match score, action items, keyword gaps, tailored bullets, cover/outreach draft.
- Applicant-first UI: separate pages for analyzer, job finder, and tools/history.
- Jobs finder: fetch recent jobs (Adzuna, RemoteOK, Remotive, sample Lever/Greenhouse boards), filter by look-back window, rank by resume similarity, export CSV/print.
- Custom weighting + skill heatmap: tune score weights (core skills/frameworks/cloud/agents/experience) and view sub-scores.
- Progress/history: track versioned scores and saved JDs across sessions (localStorage).

## Project layout
- `backend/app`: FastAPI app, LangGraph workflow, RAG service, jobs service
- `frontend/app`: Next.js pages (`/` landing, `/analyze`, `/jobs`, `/tools`)
- `.env.example`: environment template

## Setup
### Backend
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate    # Windows
pip install -r requirements.txt
cp ../.env.example ../.env    # then edit ../.env
uvicorn app.main:app --reload --port 8000
```
Env vars (set in `.env`):
- `TALENTMATCH_OPENAI_API_KEY` (required)
- `TALENTMATCH_LLM_MODEL` (default `gpt-4o-mini`)
- `TALENTMATCH_EMBEDDING_MODEL` (default `text-embedding-3-large`)
- `TALENTMATCH_EMBEDDING_DIMENSIONS` (default `1536`; match pgvector column if used)
- Supabase (optional for citations): `TALENTMATCH_SUPABASE_URL`, `TALENTMATCH_SUPABASE_KEY`, `TALENTMATCH_SUPABASE_TABLE`, `TALENTMATCH_SUPABASE_SCHEMA`
- Jobs (optional): `TALENTMATCH_ADZUNA_APP_ID`, `TALENTMATCH_ADZUNA_APP_KEY`, `TALENTMATCH_ADZUNA_COUNTRY` (`us` default)

Health: `GET http://localhost:8000/api/health`  
Analyze: `POST http://localhost:8000/api/match` with `{"resume_text": "...", "job_description": "...", "weights": {}}`  
Jobs: `POST http://localhost:8000/api/jobs/search` with `{"resume_text": "...", "query": "engineer", "days": 1, "limit": 50}`

### Frontend
```bash
cd frontend
npm install
NEXT_PUBLIC_API_BASE=http://localhost:8000 npm run dev
# open http://localhost:3000
```

## Jobs sources (current)
- Adzuna (needs app_id/key; supports `max_days_old`)
- RemoteOK, Remotive (public)
- Sample Lever/Greenhouse boards (replace with your own boards for better coverage)
- Deduped and ranked by resume similarity (falls back gracefully if embeddings fail)

## Supabase pgvector (optional)
Enable `vector` and create table sized to `TALENTMATCH_EMBEDDING_DIMENSIONS` (default 1536):
```sql
create extension if not exists vector;
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  content text,
  metadata jsonb,
  embedding vector(1536)
);
```

## Notes
- Keep secrets out of git: `.env` is ignored; `.env.example` uses placeholders.
- If you change embedding dimension, update pgvector column size and `.env`.
- Python 3.14+ shows a Pydantic V1 warning; functionality remains unaffected.

## Run tests
- Backend: add tests under `tests/`, run `pytest`
- Frontend: `npm run lint` and `npm run typecheck` from `frontend/`
