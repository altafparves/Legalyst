# Legalyst: project memory

Compliance checklist app for Indonesian micro/small F&B and retail businesses. Flow: business profile → KBLI match → compliance checklist → draft documents.

## Standing decisions

- **No Azure.** The department Azure account is not available. Do not add Azure SDKs, Azure OpenAI, App Service, Azure Queue, or Azure Blob. See [docs/infra.md](docs/infra.md) and [docs/ai-stack.md](docs/ai-stack.md).
- **Cloud & Hosting Stack (Option A — Free Tier; Option B — Self-Hosted VPS Pending):**
  - **Frontend:** **Vercel** (Next.js in `frontend/`), or Dockerized Next.js standalone on VPS.
  - **Backend API:** **Render / Vercel** (Dockerized FastAPI in `backend/`), or Dockerized FastAPI on VPS behind Caddy/Nginx + Cloudflare Proxy.
  - **Database + Vector Store:** **Supabase PostgreSQL + `pgvector`** (`DATABASE_URL` via SQLAlchemy + Alembic; local dev and VPS use `pgvector/pgvector:pg16` in `docker-compose.yml`).
  - **File Storage:** **Supabase Storage** (`generated-documents` bucket for generated PDFs, replacing Azure Blob `#32`), with built-in automatic fallback to direct FastAPI streaming (`/api/v1/documents/download/*`) when running on VPS without external object storage (or Cloudflare R2 / MinIO if S3 bucket is required).
  - **Async Jobs:** **FastAPI `BackgroundTasks`** in-process (replacing Azure Queue `#32`).
- **AI = Google AI (`gemini-2.5-flash`) & Meta developer platform API (`muse-spark-1.3`)** for generation and chat. Since Meta API credits may be exhausted, **Google AI (`gemini-2.5-flash`)** is the primary zero-cost/low-cost fallback (sharing `GEMINI_API_KEY` with embeddings), alongside OpenAI-compatible alternatives (`gpt-4o-mini` / `deepseek-chat`). Keep `base_url` and model name configurable via env vars. Embeddings: Google AI (`gemini-embedding-001` with `output_dimensionality=1536`, L2-normalized). See [docs/ai-stack.md](docs/ai-stack.md).
- **RAG, not training.** No model is trained or fine-tuned.
- **Database schema:** `regulation_chunks.embedding` is `vector(1536)` and needs a migration if the embedding model dimension ever changes (see [docs/schema.md](docs/schema.md)).
- **Data:** the obligations corpus follows `data/TEMPLATE_obligations.csv` and `data/README.md`. Each row needs `source_url` and `source_article`.
- **KBLI:** use KBLI 2025 (`data/kbli_2025.csv`), 5-digit codes.

- **Legal basis:** PP 5/2021 is revoked by PP 28/2025 (Pasal 550 huruf b), and Perban BKPM 3/4/5 2021 are revoked by Permen Investasi dan Hilirisasi/BKPM No. 5 Tahun 2025. Cite the new rules; `test_no_row_cites_revoked_regulations` guards the corpus. Changes to citations need a legal read (see `docs/superpowers/reviews/`).

## Local dev gotchas

- **The backend reads environment variables only, not `.env`.** `uvicorn` and `alembic` fall back to the Docker Postgres at `localhost:55432` unless `DATABASE_URL` is exported. `backend/scripts/ingest_regulations.py` is the opposite: it loads the root `.env`, which may point at Supabase. Always pass `DATABASE_URL=...` explicitly when running it, and never run tests against Supabase (use `sqlite:///:memory:`).
- **Every schema change ships with an Alembic migration, and every environment must run `alembic upgrade head`** (local Docker, Supabase, VPS) before the new code. A missing column shows up as a 500 on `POST /api/v1/business-profile`, then as a failed Documents screen. After obligation CSV edits, re-run the ingest script.
- Frontend e2e (`npx playwright test`) builds and serves on port 3100 with a mocked API. Kill any stale server on 3100 first, or Playwright reuses an old build.
