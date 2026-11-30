# Bug Log

Persona E2E run, 2026-11-30, branch `test/e2e-personas-v2`, based on `origin/dev` @ 39e72ee.
This replaces an earlier log written against a stale local `main`; those findings were mostly invalid
(profiler, checklist, documents, auth guard, logout and mobile nav all exist on `dev`).

Severity: **High** breaks a core feature, **Med** wrong behaviour, **Low** polish, **Info** environment.

| ID | Sev | Status | Summary |
|---|---|---|---|
| B-01 | High | **Fixed** | Default Gemini models are retired (404), so every LLM call fell back to template text |
| B-02 | High | **Fixed** | Default `LLM_TIMEOUT_SECONDS=8` is below Gemini's 10 s minimum deadline, so calls were rejected |
| B-03 | Med | **Fixed** | Email is case-sensitive: `Rafli.Demo@Example.com` created a second account |
| B-04 | Med | Open | Code contradicts AGENTS.md: LLM chain is Gemini then OpenRouter; Meta `muse-spark` is never called |
| B-05 | Med | **Fixed** | "Next up" (Beranda, checklist groups) now lists OSS/NIB first, then PIRT, Halal, SPT; chat context already gives OSS the first slots |
| B-06 | Low | Open | Profiler gives confident-looking codes for nonsense or English input |
| B-07 | Low | Open | Owner name is never collected; scale cannot be set to "kecil" |
| B-08 | Low | **Fixed** (Batch 3 PR) | Legal sheet label reads "KUTIPAN · CONTOH" (quote, example); now "Ringkasan kewajiban" |
| B-09 | Low | Open | Console shows a red 404 on first onboarding (the expected "no profile yet" probe) |
| B-10 | Info | Open | `backend/.env` points at the live Supabase DB and Storage; local tests must override |
| B-11 | Info | Open | Docker Desktop would not start, so Postgres + pgvector was not exercised |
| B-12 | High | **Fixed** (Batch 1, #145) | KBLI search for "rumah makan" ranked 46491/47xxx above 56101; no aliases |
| B-13 | High | Open, **not reproduced** | Documents screen failed on the tester's local run ("Dokumen gagal dibuat") |
| B-15 | High | **Fixed** (needs user review) | Citations pointed at revoked rules (PP 5/2021, Perban BKPM 3/4/5 2021); LKPM deadline was 10 Jul/Jan, Permen 5/2025 says 15. Remapped to PP 28/2025 and Permen 5/2025, see `docs/superpowers/reviews/2026-12-01-pp28-2025-recheck.md` |
| B-14 | Med | **Fixed** (Batch 3 PR) | Every API failure said "Periksa koneksi internet"; network, timeout, 4xx and 5xx were not told apart |

## Details

### B-01 Retired Gemini models (High, fixed)
- **Evidence:** API log `LLM provider=gemini model=gemini-2.5-flash failed: 404 NOT_FOUND ... no longer available to new users`.
- **Impact:** checklist titles were raw IDs ("Kewajiban HALAL-001 (HALAL)", 21 of 21) and chat gave a fixed template answer, not an AI answer.
- **Fix:** defaults are now `gemini-3.5-flash-lite` (primary, verified working) and `gemini-3.8-flash` (fallback; returned a temporary 503 during testing). `backend/app/config.py`, `backend/app/services/compliance.py`, `backend/.env.example`. Still overridable via `GEMINI_CHAT_MODEL` / `GEMINI_FALLBACK_MODEL`.
- **Verified:** checklist titles are plain-language in the UI ("Kepemilikan NIB dan Sertifikat Standar"); 4 of 5 repeated runs fully synthesized in about 4 s (1 run left 1 title raw). Chat returns a generated answer in about 5 s.
- **Note:** AGENTS.md still names `gemini-2.5-flash`; update it when convenient.

### B-02 LLM timeout below provider minimum (High, fixed)
- **Evidence:** `400 INVALID_ARGUMENT: Manually set deadline 8s is too short. Minimum allowed deadline is 10s.`
- **Fix:** default raised to 20 s in `config.py`, `compliance.py` and `.env.example`.
- **Guard:** `backend/tests/test_llm_defaults.py` fails if defaults point at retired models or the timeout drops below 10 s.

### B-03 Case-sensitive email (Med, fixed)
- **Before:** duplicate register with different case returned 201; login with upper-case email returned 401.
- **Fix:** register and login compare `lower(email)`; new emails are stored lower-case. Existing mixed-case accounts still log in. Tests added in `backend/tests/test_auth.py`.
- **Not done:** a `lower(email)` unique index migration. Check existing rows for collisions first.

### B-04 Provider chain vs standing decision (Med, open)
- AGENTS.md: Meta primary, Gemini fallback, no OpenRouter. Code (`_generate_grounded_json`): Gemini, Gemini lite, OpenRouter. Decide which is right, then align code or docs.

### B-05 Ordering (Med, open)
- Beranda "Berikutnya" shows HALAL-005 (put the halal label on packaging, which comes after certification). The chat answer to "which permit first?" lists only halal items and says the main business permit is not in the corpus.
- Expected: NIB (OSS) first for a new business.

### B-06 Weak matches (Low, open)
- `POST /api/v1/profiler/match`: "asdf qwer zxcv" returns 47592 at 0.54; the English sentence returns 46322 at 0.60. Correct cases score 0.65 to 0.70, so a threshold would separate them. The prompt-injection input did not hijack the result.

### B-07 Missing owner name and scale (Low, open)
- Profile stores business name, location, description and KBLI only. PDFs have a blank "Penanggung Jawab" with no name. Sadewa (2 helpers) was saved as scale "mikro" with no way to choose "kecil".

### B-08 / B-09 / B-10 / B-11
- B-08: `Kutipan · Contoh` may tell users the citation is only an example. Confirm intent.
- B-09: harmless but noisy for anyone watching the console.
- B-10: running the backend from `backend/.env` writes to production. Use a local `DATABASE_URL` and blank `SUPABASE_*` for tests.
- B-11: the pgvector retrieval path (`regulation_chunks`) and Alembic migrations were not run.

### B-13 Documents failure not reproduced (High, open)
- 2026-12-01: ran the API on a throwaway SQLite DB (`backend/scripts/run_local_sqlite.py`, port 8010) and the frontend on port 3010, then opened `/documents` as a fresh user: `POST /business-profile` 200, `POST /documents/generate` 200 (x2 because of React dev strict mode), three documents "Selesai". The screen logic works on a healthy stack.
- Likely cause is the tester's own backend, which per B-10 uses `backend/.env` (live Supabase): a failing DB call, missing table or session problem. **To confirm:** read the uvicorn terminal for the traceback and the browser Network tab for `/api/v1/documents/generate` (status and response body).
- The screen now shows the HTTP status and backend detail under "Detail teknis" (B-14), so the next occurrence names its own cause.

## Invalidated from the first log
Journey missing, no endpoints, no route guard, no logout or login-aware nav, and the 375 px nav overflow were all artifacts of testing a stale `main`. They work on `dev`.

### B-13 addendum: probable cause and hardening
- If the tester ran the branch against a database where migration `4c7d1e8a2b34` (adds `obligations.title`) was not applied, `db.query(Obligation)` fails; on Postgres that leaves the transaction aborted. `generate_checklist` now calls `db.rollback()` and falls back to the CSV corpus, so the checklist no longer poisons the session. **Deploy steps: `alembic upgrade head`, then re-run `backend/scripts/ingest_regulations.py`.**
