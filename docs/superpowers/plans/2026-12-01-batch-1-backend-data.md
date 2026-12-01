# Persona Rafli Fixes, Batch 1 (Backend and Data) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct KBLI matching for F&B queries, give the checklist hand-written titles, make "Tanya aturan" answers cover every track without IDs or duplicates, and (after user review) move legal citations from PP 5/2021 to PP 28/2025.

**Architecture:** KBLI search becomes an in-memory scored ranking over the 313-row catalog plus a new alias CSV. A `title` column is added to the obligations corpus end to end (CSV → Postgres model → loader). Chat retrieval guarantees per-track slots, and its no-LLM fallback becomes a grouped, ID-free template.

**Tech Stack:** FastAPI, SQLAlchemy + Alembic, pytest, numpy, Google AI (`gemini-3.5-flash-lite`), Next.js (one small edit).

**Spec:** `docs/superpowers/specs/2026-12-01-persona-rafli-bugfix-design.md`

## Global Constraints

- No Azure. RAG only. KBLI 2025, 5-digit codes. Every obligation row needs `source_url` and `source_article` (AGENTS.md).
- Do not edit `data/kbli_2025.csv` (BPS-sourced); aliases go in `data/kbli_aliases.csv`.
- Obligation `title`: plain Indonesian, 60 characters or fewer, no obligation ID, no track name in parentheses.
- Users must never see `[OSS-001]`-style IDs in chat answers.
- Gemini stays the first LLM; behavior must be correct with all LLMs down.
- Legal wording changes (Task 5) are not merged until the user approves the review table.

## Review Focus

- Query "rumah makan padang" and "warteg" return 56101 first; "rumah potong babi" still returns 10112.
- Query with extra spaces, uppercase, or punctuation ("  Rumah  Makan!! ") ranks the same as the clean query.
- Digit queries ("561", "56101") still prefix-match and ignore aliases.
- A checklist whose DB rows predate the `title` column (title NULL) falls back to `_derive_title`, not an error.
- Chat with only one track in the pool, or an empty pool, does not crash and has no IDs in the fallback.
- LLM returns an answer containing `[HALAL-001]`: it is stripped before returning to the user.

---

## File Structure

| File | Responsibility |
|---|---|
| `data/kbli_aliases.csv` (new) | `kode,alias` common names per KBLI |
| `backend/app/services/profiler.py` | `search_kbli` scoring, `match_kbli` stopwords + alias boost |
| `data/TEMPLATE_obligations.csv`, `data/obligations_*.csv`, `data/README.md` | new `title` column |
| `backend/app/models.py`, `backend/alembic/versions/<new>_add_obligation_title.py` | `Obligation.title` nullable column |
| `backend/scripts/ingest_regulations.py` | write `title` on ingest |
| `backend/app/services/compliance.py` | read `title`, retrieval diversity, prompt, dedupe, fallback, ID stripping |
| `frontend/app/(app)/tanya/page.tsx` | drop duplicate disclaimer |
| `docs/superpowers/reviews/2026-12-01-pp28-2025-recheck.md` (new) | per-row review table for user sign-off |

---

### Task 1: KBLI alias file and ranked search

**Files:**
- Create: `data/kbli_aliases.csv`
- Modify: `backend/app/services/profiler.py` (`search_kbli`, new `load_kbli_aliases`)
- Test: `backend/tests/test_kbli_search.py`

**Interfaces:**
- Produces: `load_kbli_aliases() -> dict[str, tuple[str, ...]]` (kode → lowercase aliases, `lru_cache`). Used by Task 2.
- Produces: `search_kbli(query: str, limit: int = 20) -> list[KbliCandidate]`, same signature, new ranking.

- [ ] **Step 1: Write failing tests** in `test_kbli_search.py`:
  - `test_rumah_makan_ranks_56101_first`: `q="rumah makan"` → `body[0]["kode"] == "56101"`.
  - `test_rumah_makan_padang_and_warteg_alias`: `q="rumah makan padang"` and `q="warteg"` → first is `56101`.
  - `test_rumah_potong_babi_still_10112`: `q="rumah potong babi"` → first is `10112`.
  - `test_query_normalisation`: `q="  Rumah  MAKAN!! "` gives the same list of kodes as `q="rumah makan"`.
  - `test_digit_query_ignores_aliases`: `q="56101"` → `["56101"]`.
- [ ] **Step 2: Run** `cd backend && pytest tests/test_kbli_search.py -v`. Expected: the new rank tests FAIL (currently 46491-style codes first).
- [ ] **Step 3: Create `data/kbli_aliases.csv`** (`kode,alias`, one alias per row). Cover every KBLI in `data/obligations_*.csv` `kbli_scope` that is F&B or retail-food; minimum for 56101: rumah makan, warteg, restoran, padang, warung makan, warung nasi, resto, kedai. Derive other aliases from titles in `kbli_2025.csv` (e.g. 56102 → kafe, kedai kopi; 56104 → pkl, kaki lima, gerobak; 10794 → keripik).
- [ ] **Step 4: Implement** in `profiler.py`. Normalise query with `re.findall(r"\w+", q.lower())`. Score per entry, highest first: 3 = full phrase appears in an alias or the title; 2 = all tokens appear in aliases+title (token-level word match, not substring); 1 = all tokens appear in description (word match); 0 = skip. Sort by `(-score, kode)`. Keep the digit-prefix branch and the empty-query branch unchanged. Return `score=` as the normalised value (score/3, rounded to 2 decimals) instead of the constant 1.0.
- [ ] **Step 5: Run** `pytest tests/test_kbli_search.py -v`. Expected: all PASS.
- [ ] **Step 6: Commit** `git add data/kbli_aliases.csv backend/app/services/profiler.py backend/tests/test_kbli_search.py && git commit -m "fix(backend): rank KBLI search by relevance with aliases"`

### Task 2: Semantic matcher: stopwords and alias boost

**Files:**
- Modify: `backend/app/services/profiler.py` (`_STOPWORDS_ID`, `_lexical_fallback`, `match_kbli`)
- Modify: `data/kbli_eval.csv` (append cases)
- Test: `backend/tests/test_ai_services.py`

**Interfaces:**
- Consumes: `load_kbli_aliases()` from Task 1.
- Produces: `match_kbli(description: str) -> list[KbliCandidate]`, same signature.

- [ ] **Step 1: Write failing tests**: `test_match_kbli_lexical_rumah_makan_padang` (no `GEMINI_API_KEY`, monkeypatch `VECTORS_PATH` to a missing path) asserts the top candidate for "Saya buka rumah makan Padang" is `56101`. `test_match_kbli_alias_boost_keeps_semantic_order` stubs `embed_query` and a fake vectors array and asserts a candidate whose alias appears in the description is lifted into the top 3.
- [ ] **Step 2: Run** `pytest tests/test_ai_services.py -v -k match_kbli`. Expected: FAIL.
- [ ] **Step 3: Implement**: remove `"rumah"` from `_STOPWORDS_ID` (keep `"rumahan"`). In `_lexical_fallback`, add +2 to `raw_score` per alias contained in the lowercase description. In the semantic path, add 0.15 to the cosine similarity for any entry whose alias is contained in the description, before taking the top 3, and cap the final score at 1.0.
- [ ] **Step 4: Append 6 rows to `data/kbli_eval.csv`** for rumah makan / warteg / kedai kopi / gerobak descriptions with expected codes, and run `python scripts/eval_matcher.py` from the repo root. Expected: accuracy no lower than before the change (note both numbers in the commit body).
- [ ] **Step 5: Run** `pytest tests/test_ai_services.py tests/test_kbli_search.py -v`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -am "fix(backend): keep 'rumah' token and boost alias hits in KBLI matcher"`

### Task 3: Obligation `title` column end to end

**Files:**
- Modify: `data/TEMPLATE_obligations.csv`, `data/obligations_oss.csv`, `data/obligations_pirt.csv`, `data/obligations_halal_spt.csv`, `data/README.md`
- Modify: `backend/app/models.py` (`Obligation`)
- Create: `backend/alembic/versions/4c7d1e8a2b34_add_obligation_title.py`
- Modify: `backend/scripts/ingest_regulations.py:140`, `backend/app/services/compliance.py` (`generate_checklist`, `_derive_title` docstring)
- Test: `backend/tests/test_corpus.py`, `backend/tests/test_checklist.py`

**Interfaces:**
- Produces: CSV column `title` inserted directly after `obligation_id` in all five CSVs (same header order everywhere, since `test_corpus` compares headers to the template).
- Produces: `Obligation.title: Mapped[str | None]` (`String(120)`, nullable).
- Produces: `ChecklistItem.title` now equals the CSV title when present.

- [ ] **Step 1: Write failing tests**: in `test_corpus.py`, extend the row rules test: every row has a non-empty `title`, `len(title) <= 60`, and no `OSS-`/`HALAL-`/`PIRT-`/`SPT-` ID substring. In `test_checklist.py`, add `test_checklist_titles_come_from_corpus` (with LLM keys unset, the title of `OSS-004` for KBLI 56101 equals the CSV title) and `test_checklist_title_falls_back_when_db_title_null` (build an `Obligation` row with `title=None`; the item title is the derived fallback, not an error).
- [ ] **Step 2: Run** `pytest tests/test_corpus.py tests/test_checklist.py -v`. Expected: FAIL (no column).
- [ ] **Step 3: Write one title per row** (about 53: 28 OSS, 10 PIRT, 15 halal/SPT; recount from `wc -l` minus headers). Style: noun phrase an owner understands, e.g. `OSS-004` → "Urus NIB & Sertifikat Standar", `HALAL-001` → "Ajukan Sertifikasi Halal". Add the column to the template header, README (required, ≤60 chars, plain Indonesian, no IDs) and all rows with a small one-off script kept in the scratchpad, not committed.
- [ ] **Step 4: Add model column and Alembic migration** (`op.add_column("obligations", sa.Column("title", sa.String(120), nullable=True))`, plus downgrade). Update `ingest_regulations.py` to write `title`.
- [ ] **Step 5: In `generate_checklist`**, include `"title": r.title` in DB-row dicts; set `title=(str(r.get("title") or "").strip() or _derive_title(...))`. In the LLM synthesis step, stop overwriting `title` (keep summaries only); adjust `_apply_synthesized_map` and the prompt rule 3 accordingly.
- [ ] **Step 6: Run** `pytest -q` from `backend/`. Expected: all PASS, including `test_corpus`.
- [ ] **Step 7: Commit** `git add data backend && git commit -m "feat(data): add human-readable obligation titles"`

### Task 4: Tanya aturan retrieval, prompt, citations, fallback

**Files:**
- Modify: `backend/app/services/compliance.py` (`answer_compliance_question`, `_build_deterministic_chat_fallback`, new `_select_diverse_context`, new `_strip_obligation_ids`)
- Modify: `frontend/app/(app)/tanya/page.tsx:4,15` (remove `DisclaimerBanner`)
- Test: `backend/tests/test_chat_rag.py`

**Interfaces:**
- Produces: `_select_diverse_context(pool: dict[str, dict[str, str]], track_of: dict[str, str], per_track: int = 2, max_total: int = 8) -> list[dict[str, str]]` (keeps retrieval order, at most `per_track` first, then fills remaining slots by original order).
- Produces: `_strip_obligation_ids(text: str) -> str` (removes `[XXX-000]` and bare `XXX-000` tokens and tidies spaces).
- Produces: `_dedupe_citations(cits: list[ChatCitation]) -> list[ChatCitation]` (unique by `(source_article, source_url)`).

- [ ] **Step 1: Write failing tests** in `test_chat_rag.py`:
  - `test_diverse_context_covers_all_tracks`: a pool of 6 HALAL ids and 1 each of OSS and PIRT gives a context containing all three tracks, max 8.
  - `test_strip_obligation_ids`: `"Wajib [HALAL-001] dan OSS-004 ya"` → `"Wajib dan ya"`.
  - `test_chat_answer_has_no_ids_and_deduped_citations`: stub the LLM to return an answer with `[HALAL-001]` and ids from three obligations sharing the same article and URL; assert no `-\d{3}` in `answer` and `len(citations) == 1`.
  - `test_chat_fallback_without_llm_groups_by_track_without_ids`: keys unset, KBLI 56101; answer contains no ID pattern, mentions at least OSS and HALAL wording, `citations` deduped.
  - `test_chat_fallback_empty_pool`: no obligations → existing "belum ditemukan" message.
- [ ] **Step 2: Run** `pytest tests/test_chat_rag.py -v`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Retrieval `limit=10`. Build the pool from chunks then checklist as today, but select context with `_select_diverse_context` (track from checklist items; chunks with unknown track count as their own group). Send up to 8 contexts. Replace the system prompt rules 2 and 5: write a short structured Indonesian answer grouped by permit; never print obligation IDs, refer to regulations by name and article; keep the JSON reply shape. Pass `_strip_obligation_ids` over the LLM answer and dedupe citations. Rewrite the fallback: one line per track present ("Izin usaha (OSS): …"), using each item's `title` and first sentence, no IDs, citations via `_dedupe_citations`, up to 2 items per track.
- [ ] **Step 4: Edit `tanya/page.tsx`** to remove the `DisclaimerBanner` import and usage (the answer already renders `result.disclaimer`). Run `cd frontend && npx vitest run && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Run** `cd backend && pytest -q`. Expected: all PASS.
- [ ] **Step 6: Commit** `git commit -am "fix(chat): per-track retrieval, ID-free answers, deduped citations, single disclaimer"`

### Task 5: PP 28/2025 re-check (draft, then apply after approval)

**Files:**
- Create: `docs/superpowers/reviews/2026-12-01-pp28-2025-recheck.md`
- Modify (only after approval): `data/obligations_oss.csv` and any other CSV row citing PP 5/2021; `backend/app/schemas.py:198,202,263` examples; `backend/app/services/documents.py:40`; `frontend/lib/data/obligations-oss.json`

**Interfaces:**
- Consumes: Task 3 titles (the review table references rows by `obligation_id` and `title`).

- [ ] **Step 1: List the rows**: `grep -n "5 Tahun 2021" data/*.csv` (18 rows expected). Confirm the status of PP 5/2021 and PP 28/2025 on peraturan.bpk.go.id (JDIH BPK), and record the URL used.
- [ ] **Step 2: For each row**, read the matching provision in PP 28/2025 and write one table row: `obligation_id | title | current source_article | proposed source_article | proposed source_url | what changed | confidence`. Mark `confidence: unsure` wherever the article could not be matched. Never guess an article number.
- [ ] **Step 3: Commit the review file only** (`git add docs/superpowers/reviews && git commit -m "docs: PP 28/2025 citation re-check for review"`), then stop and ask the user to approve or edit the table.
- [ ] **Step 4 (after approval): Apply** the approved values to the CSVs, mock JSON, schema examples, and `documents.py:40` text. Run `pytest -q` (backend) and `npx vitest run` (frontend). Expected: PASS; `grep -rn "5 Tahun 2021" data backend/app` returns only text that says PP 5/2021 was revoked, if any.
- [ ] **Step 5: Commit** `git commit -am "fix(data): update legal basis to PP 28/2025 (user-approved)"`

---

## Batch gate

- [ ] `cd backend && pytest -q` all green; `cd frontend && npx vitest run && npx tsc --noEmit` green.
- [ ] Manual: run API + `next dev`, search "rumah makan" in onboarding, open the checklist for 56101 (titles readable), ask "apa saja izin warung makan nasi padang" (answer covers NIB/SLHS/Halal, no IDs, one disclaimer).
- [ ] Update `docs/testing/bug-log.md` with the new status per bug, then open the PR and stop for the user's local test before Batch 2.
