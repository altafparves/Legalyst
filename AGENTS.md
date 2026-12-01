# Legalyst: project memory

Compliance checklist app for Indonesian micro/small F&B and retail businesses. Flow: business profile → KBLI match → compliance checklist → draft documents.

## Standing decisions

- **No Azure.** The department Azure account is not available. Do not add Azure SDKs, Azure OpenAI, App Service, Azure Queue, or Azure Blob. See [docs/infra.md](docs/infra.md) and [docs/ai-stack.md](docs/ai-stack.md).
- **Cloud & Hosting Stack (production = self-hosted on one Tencent Cloud Lighthouse VPS, live at https://legalyst.duckdns.org):**
  - **Deployment:** `docker-compose.prod.yml` (Caddy, Next.js, FastAPI, Postgres) on Ubuntu 22.04. Architecture, runbook and diagram: [docs/cloud-architecture.md](docs/cloud-architecture.md). The earlier Vercel / Render / Supabase layout in [docs/infra.md](docs/infra.md) is retired.
  - **Frontend:** Dockerized Next.js standalone (`frontend/Dockerfile`).
  - **Backend API:** Dockerized FastAPI (`backend/Dockerfile`, build context = repo root because the app reads `data/`), behind Caddy with automatic HTTPS.
  - **Database + Vector Store:** **PostgreSQL 16 + `pgvector`** in a container on an internal Docker network (`DATABASE_URL` via SQLAlchemy + Alembic). Local dev uses `docker-compose.yml`. Daily `pg_dump` via `deploy/backup.sh`.
  - **File Storage:** generated PDFs are streamed by FastAPI (`/api/v1/documents/download/*`). Supabase Storage is optional and unused in production.
  - **Async Jobs:** **FastAPI `BackgroundTasks`** in-process (replacing Azure Queue `#32`).
  - **Security baseline:** Lighthouse firewall allows only 22/80/443, `ufw` + `fail2ban`, key-only SSH, no secrets in Git (`.env.prod` lives on the server only).
- **AI = Google AI (Gemini)** for generation, chat and embeddings, using one `GEMINI_API_KEY`. The Meta API key and OpenRouter/DeepSeek keys are revoked and unused. Keep provider, `base_url` and model names configurable via env vars. Embeddings: `gemini-embedding-001` with `output_dimensionality=1536`, L2-normalized. See [docs/ai-stack.md](docs/ai-stack.md).
- **RAG, not training.** No model is trained or fine-tuned.
- **Database schema:** `regulation_chunks.embedding` is `vector(1536)` and needs a migration if the embedding model dimension ever changes (see [docs/schema.md](docs/schema.md)).
- **Data:** the obligations corpus follows `data/TEMPLATE_obligations.csv` and `data/README.md`. Each row needs `source_url` and `source_article`.
- **KBLI:** use KBLI 2025 (`data/kbli_2025.csv`), 5-digit codes.

- **Legal basis:** PP 5/2021 is revoked by PP 28/2025 (Pasal 550 huruf b), and Perban BKPM 3/4/5 2021 are revoked by Permen Investasi dan Hilirisasi/BKPM No. 5 Tahun 2025. Cite the new rules; `test_no_row_cites_revoked_regulations` guards the corpus. Changes to citations need a legal read (see `docs/superpowers/reviews/`).

## Local dev gotchas

- **The backend reads environment variables only, not `.env`.** `uvicorn` and `alembic` fall back to the Docker Postgres at `localhost:55432` unless `DATABASE_URL` is exported. `backend/scripts/ingest_regulations.py` is the opposite: it loads the root `.env`, which may point at Supabase. Always pass `DATABASE_URL=...` explicitly when running it, and never run tests against Supabase (use `sqlite:///:memory:`).
- **Every schema change ships with an Alembic migration, and every environment must run `alembic upgrade head`** (local Docker, Supabase, VPS) before the new code. A missing column shows up as a 500 on `POST /api/v1/business-profile`, then as a failed Documents screen. After obligation CSV edits, re-run the ingest script.
- Frontend e2e (`npx playwright test`) builds and serves on port 3100 with a mocked API. Kill any stale server on 3100 first, or Playwright reuses an old build.
