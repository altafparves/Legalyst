# AI stack

Last updated: 2026-12-01

Legalyst uses **Google AI (Gemini)** for embeddings, generation and chat, with a single `GEMINI_API_KEY`.
No model is trained or fine-tuned: the system is retrieval plus prompting.

## Decisions

| Piece | Choice | Notes |
|---|---|---|
| Embeddings | `gemini-embedding-001` via `google-genai` | `output_dimensionality=1536`, L2-normalised, task types `RETRIEVAL_DOCUMENT` and `RETRIEVAL_QUERY` |
| Generation and chat | `gemini-3.5-flash-lite` | Fallback model configured separately (`GEMINI_FALLBACK_MODEL`) |
| Vector store | PostgreSQL 16 + `pgvector` | HNSW cosine index on `regulation_chunks.embedding vector(1536)` |
| KBLI vectors | `data/kbli_vectors.npy` | 313 codes embedded once and cached |
| Configuration | Environment variables | Provider, `base_url` and model names are not hard-coded (`LLM_PROVIDER`, `GEMINI_*`) |

`vector(1536)` is fixed in the schema. If the embedding model dimension ever changes, add an
Alembic migration first (see [schema.md](schema.md)).

## How the pieces are used

1. **Profiler:** business description, embedding, cosine similarity against the KBLI vectors, top three candidates.
2. **Checklist:** a deterministic rule engine selects obligations by KBLI code, scale and risk tier. Relevant
   regulation clauses are retrieved from `regulation_chunks`, and the model explains each obligation in plain
   Bahasa Indonesia with its citation.
3. **Documents:** fixed templates filled from the profile. No LLM writes statutory wording.

## KBLI matching accuracy

Measured on 2026-12-01 with embeddings only (no re-ranking), over the 26 descriptions in
`data/kbli_eval.csv` against the 313 codes in `data/kbli_2025.csv`:

| Metric | Result |
|---|---|
| Top-1 | 21 / 26 (81%) |
| Top-3 | 25 / 26 (96%) |

Reproduce with `python scripts/eval_embedding.py` (needs `GEMINI_API_KEY`). The set is small, so treat
these as a sanity check, not a benchmark.

## Data

| Data | Rows | Used for |
|---|---|---|
| `data/kbli_2025.csv` | 313 | Profiler |
| `data/obligations_oss.csv`, `obligations_pirt.csv`, `obligations_halal_spt.csv` | 53 in total | Rule engine and retrieval |
| `data/kbli_eval.csv` | 26 | Profiler evaluation |

Every obligation row carries `source_url` and `source_article`, and a test fails if a row cites a revoked regulation.
