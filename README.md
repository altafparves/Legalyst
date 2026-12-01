# Legalyst

**A compliance copilot for Indonesian micro and small food & beverage and retail businesses (UMKM). Describe your business in plain Bahasa Indonesia and get your KBLI 2025 code, a cited checklist of the permits you need, and draft documents to sign.**

Starting a warung, a home bakery or a small shop in Indonesia means dealing with OSS-RBA (business licence), KBLI (sector code), P-IRT (home food safety), Halal certification and annual tax filing, each run by a different agency. The portals assume you already know your 5-digit KBLI code and the legal vocabulary, and consultants cost more than a small producer can pay.

Legalyst takes a one-or-two sentence description of the business and works out the rest. Every requirement links to the article it comes from, and anything the system cannot confirm is flagged for manual verification instead of guessed.

> Capstone project, Group 5. Not legal advice, see the [disclaimer](#disclaimer).

---

## Live

| Resource | Link |
| :--- | :--- |
| Web app | https://legalyst.duckdns.org |
| API docs (Swagger UI) | https://legalyst.duckdns.org/docs |
| API health | https://legalyst.duckdns.org/health |
| Project documentation | https://altafparves.github.io/Legalyst/ |
| Demo video | _coming soon_ |

---

## Try it (for judges)

There is no shared test account. Sign up with any email, it takes under a minute and nothing is verified by email.

1. Open https://legalyst.duckdns.org, choose **Daftar** (register), create an account, then **Masuk** (log in).
2. On the onboarding screen, paste one of the descriptions below, or write your own in Bahasa Indonesia.
3. Review the **top-3 KBLI 2025 matches** with their risk tier. Confirm one, or search the codebook to override it.
4. Open **Checklist**. Filter by track (OSS-RBA, P-IRT, Halal, SPT), follow a citation to its source article, and look for items flagged for manual verification.
5. Open **Dokumen**. Download an individual PDF or the full ZIP, each pre-filled with your business profile.
6. Optional: open **Tanya aturan** and ask a follow-up question about the rules. The answer is grounded in the retrieved regulation text.

Sample descriptions and what to expect:

| Paste this | Expected KBLI | What it shows |
| :--- | :--- | :--- |
| `Saya buka rumah makan masakan Padang di ruko sewaan di Depok, pelanggan bisa makan di tempat atau bungkus. Juga jual lewat GoFood dan GrabFood. Karyawan 4 orang.` | 56101 | Standard restaurant path, OSS-RBA and halal items |
| `Tiap malam saya jualan pecel lele di pinggir jalan pakai tenda yang dipasang bongkar tiap hari.` | 56102 | Vague input, no fixed premises |
| `Saya produksi kue kering dan roti di rumah, dikemas lalu dijual online dan di toko kecil depan rumah. Dibantu 2 orang.` | 10710 (47111 as alternative) | Packaged food, P-IRT and halal, two plausible codes |

The expected codes are the ones covered by the automated tests in `backend/tests/test_e2e_msme_scenarios.py`. The UI is designed for a phone-sized screen and works on desktop too.

---

## What it does

```mermaid
flowchart LR
    A["1. Onboarding<br/>Describe the business"] --> B["Top-3 KBLI 2025<br/>Confirm or override"]
    B --> C["2. Dashboard<br/>Cited checklist<br/>OSS · P-IRT · Halal · SPT"]
    C --> D["3. Documents<br/>Pre-filled PDFs + ZIP"]
```

**1. Match the business to a KBLI 2025 code.** The description is embedded and compared with the 313 food & beverage and retail codes in `data/kbli_2025.csv`. The user sees three candidates with a risk tier and can override by search.

**2. Build the checklist.** A deterministic rule engine selects obligations by KBLI code, business scale (mikro or kecil) and risk tier. Relevant clauses are retrieved from the regulation corpus with vector search, and an LLM explains each one in plain Bahasa Indonesia. The rules decide what applies; the model only explains it.

**3. Answer follow-up questions.** "Tanya aturan" answers questions about the rules using only the retrieved regulation text, with citations.

**4. Draft the documents.** Three standard forms (OSS-RBA self-declaration, P-IRT sanitation commitment, Halal self-declare statement) are filled from the profile with fixed templates. No LLM writes statutory wording.

### Guardrails

| Risk | What we do |
| :--- | :--- |
| Invented rules | Every checklist item carries a source article and URL, and the corpus requires both for each row |
| Outdated law | Citations use the current rules (PP 28/2025, Permen Investasi dan Hilirisasi/BKPM 5/2025). A test fails if any row cites a revoked regulation |
| Unclear cases | Conditional or regional requirements are shown with a manual-verification flag, not dropped |
| Legal drafting by AI | Documents come from deterministic templates |
| Model training | None. It is retrieval plus prompting, no fine-tuning |

---

## Tech stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Mobile-first, large touch targets for phone users |
| Backend | FastAPI, Python 3.12, SQLAlchemy 2, Alembic, Pydantic 2 | Typed API with an OpenAPI contract, JWT auth |
| Database and vector store | PostgreSQL 16 with pgvector | One store for relational data and `vector(1536)` embeddings with a cosine index |
| Embeddings | Google `gemini-embedding-001`, 1536 dimensions, L2-normalised | Fits the existing vector column without a migration |
| Generation and chat | Google Gemini (`gemini-3.5-flash-lite`, with a configured fallback model) | Provider and model names are set by environment variables |
| PDF generation | `fpdf2` with fixed templates | Instant, free, and no legal hallucination risk |
| Async work | FastAPI `BackgroundTasks` | Enough for the load, avoids a queue to operate |
| Hosting | Docker Compose on a single VPS, Caddy for automatic HTTPS | Cheap, reproducible, one command to bring up |
| CI | GitHub Actions (lint, build, tests) | Runs on every pull request |

---

## Architecture

```mermaid
flowchart LR
    U["Browser"] -->|HTTPS| P["Reverse proxy"]
    P --> FE["Next.js frontend"]
    P --> BE["FastAPI backend"]
    BE --> DB[("PostgreSQL + pgvector")]
    BE --> AI["Google Gemini API<br/>embeddings and generation"]
```

More detail: [`docs/cloud-architecture.md`](docs/cloud-architecture.md) · [`docs/schema.md`](docs/schema.md) · [`docs/ai-stack.md`](docs/ai-stack.md)

---

## Data

| File | Content |
| :--- | :--- |
| `data/kbli_2025.csv` | 313 food & beverage and retail 5-digit KBLI 2025 codes |
| `data/obligations_*.csv` | 53 obligations across OSS-RBA, P-IRT, Halal and SPT, each with `source_url` and `source_article` |
| `data/kbli_eval.csv` | 26 evaluation descriptions for the KBLI matcher |

---

## What is real

| Area | Status |
| :--- | :--- |
| KBLI matching, checklist, document generation | Working end to end on the live site |
| KBLI matching accuracy | Embeddings only, measured 2026-12-01 on 26 descriptions: **Top-1 81% (21/26), Top-3 96% (25/26)**. Reproduce with `python scripts/eval_embedding.py`. Small set, so a sanity check rather than a benchmark |
| Corpus coverage | Food & beverage and retail only. Other sectors are out of scope |
| Citations | Legal basis rechecked against PP 28/2025, see [`docs/superpowers/reviews/`](docs/superpowers/reviews/) |
| Usability testing | Script ready in [`docs/usability-testing.md`](docs/usability-testing.md). Sessions with MSME owners are not run yet |
| Demo video | Not recorded yet |

---

## Run it locally

Requires Python 3.12, Node.js 20+ and Docker.

```bash
git clone https://github.com/altafparves/Legalyst.git && cd Legalyst

# database
docker compose up -d postgres

# backend
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # add your GEMINI_API_KEY
export DATABASE_URL=...         # see .env.example, the backend reads the environment, not .env
alembic upgrade head
python scripts/ingest_regulations.py
uvicorn app.main:app --reload --port 8000

# frontend (new terminal)
cd frontend && npm install && cp .env.example .env.local && npm run dev
```

Checks: `ruff check . && pytest` in `backend/`, `npm run lint && npm run build && npm run test:e2e` in `frontend/`.

Docs: [PRD and screens](docs/index.md) · [database schema](docs/schema.md) · [AI stack](docs/ai-stack.md) · [cloud architecture](docs/cloud-architecture.md) · [usability test plan](docs/usability-testing.md)

---

## Repository layout

| Path | Content |
| :--- | :--- |
| `backend/` | FastAPI app, Alembic migrations, ingestion scripts, tests |
| `frontend/` | Next.js app and Playwright tests |
| `data/` | KBLI codebook, obligations corpus, evaluation set |
| `scripts/` | Offline matcher evaluation scripts |
| `deploy/` | Production compose helpers |
| `docs/` | Product, schema, AI stack and architecture notes |

---

## Team & Roles (Group 5)

| Name | Role | Focus |
| :--- | :--- | :--- |
| Altaf Parves Shua Ilham | Backend Engineer | API, database and vector schema, auth, rule engine, PDF generator, deployment and CI |
| M Dimas Dwi Ananda | Frontend Engineer | Documents screen, mobile navigation and accessibility, usability testing |
| Diffie Alfierie Iswanto | Frontend Engineer | App shell, auth wiring, Onboarding and Dashboard screens |
| Calvin | AI Engineer | KBLI profiler with embeddings, RAG synthesis and re-ranking, evaluation |

---

## Disclaimer

Legalyst gives compliance information and draft documents as a first guide for small business owners. It is **not legal advice**. Always verify final documents on the official portals (`oss.go.id`, `sppirt.pom.go.id`, `ptsp.halal.go.id`, `pajak.go.id`).
