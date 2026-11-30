# E2E Report

**Date:** 2026-11-30. **Branch:** `test/e2e-personas-v2` from `origin/dev` @ 39e72ee.
**Stack:** `next start` on :3102, FastAPI on :8010, throwaway SQLite (`backend/scripts/run_local_sqlite.py` approach), real Gemini key. Supabase was not touched.
**Browser:** Playwright, 390x844 (phone) for the main run.

## Verdict
The core journey works end to end: register, profile, KBLI match, checklist with citations, progress, AI chat, PDF and ZIP documents, logout and login.
Two real bugs made the AI features silently degrade (B-01, B-02) and are fixed. One auth bug is fixed (B-03).
**Not yet proven:** the Postgres + pgvector path and Alembic migrations (Docker Desktop would not start), and a Docker-based run for the VPS.
Open items are product-quality issues (B-04 to B-09), none blocking the demo flow.

## Uda Rafli, full run (UI)
| Step | Result |
|---|---|
| Unauthenticated visit to a protected page | PASS, redirected to /login |
| Register (password mismatch message, then success) | PASS, lands on /onboarding |
| Profiler for the Padang description | PASS, 56101 first, risk and scale shown |
| Confirm, then checklist | PASS, 21 obligations (OSS, PIRT, Halal, SPT), 0 missing citations, 11 flagged manual-verify |
| Legal-basis sheet with official-source link | PASS |
| Mark done, progress persists across logout and login | PASS (1 of 21) |
| Documents: 3 PDFs generated | PASS, content filled from profile |
| Download PDF / ZIP | PASS (`%PDF`, ZIP with 3 PDFs); PDF without a token returns 401 |
| Tanya aturan chat | PASS after fix (AI answer, citations); weak answer on "which first" (B-05) |
| Profil, Keluar, guard after logout | PASS |
| Plain-language checklist titles | FAIL before fix (B-01/B-02), PASS after |

## Other personas (API level, same backend)
| Persona | Top KBLI | Chosen | Checklist | Notes |
|---|---|---|---|---|
| Pak Anton | 56102 (0.67) | 56102 | 21 items | Matches expected |
| Sadewa | 47242 (0.70), 10710 (0.69) | 10710 | 27 items (7 PIRT) | Retail vs manufacturing ambiguity is real; saved as scale mikro (B-07) |

## Input and security checks
Empty or under 10 characters: 422. Over 1000 characters: 422. Prompt injection in the description: ignored. Nonsense or English input: confident-looking result (B-06). Wrong password: 401. Bad or missing token: 401.

## Automated suites
| Suite | Result |
|---|---|
| Backend `ruff` | clean |
| Backend `pytest` | 58 passed (54 existing + 4 new) |
| Frontend `eslint`, `vitest` | clean, 11 passed |
| Playwright smoke (`test:e2e`, mobile-360 and desktop-1280) | 8 passed |
| Playwright live (`test:live`) against the real backend | passed, before and after the fixes |

## Not covered
Postgres + pgvector retrieval, Alembic migrations, Supabase Storage upload, Meta `muse-spark` (not wired, B-04), Docker compose for the VPS, Sadewa and Anton in the browser UI, real devices.
