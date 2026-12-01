# Bug Log: local end-to-end run on `dev`

Run 2026-11-30 on `origin/dev` @ 39e72ee. Two passes: **offline** (local pgvector Postgres, no AI keys) and **online** (same, with a Gemini key). Supabase was never touched. Fixes live on branch `fix/e2e-offline-bugs`.
Severity: **High** blocks the goal, **Med** wrong behaviour, **Low** polish, **Info** note.

## Result: 15 bugs found, 14 fixed, 1 won't fix

| ID | Sev | Area | Summary | Status |
|---|---|---|---|---|
| D-01 | Med | Auth | Emails were case-sensitive, so `UDA@x.com` and `uda@x.com` were two accounts | Fixed |
| D-02 | Med | Auth | bcrypt silently truncated passwords at 72 bytes; no max length | Fixed (422 over 72 bytes) |
| D-03 | Med | Matcher | Keyword fallback ranked wrong and looked confident (score 0.81 for a wrong code) | Fixed: scores capped below 0.5, response has `mode: "keyword"`, UI shows a notice and goes to manual search |
| D-04 | Med | Checklist | Placeholder titles "Kewajiban OSS-004 (OSS)" when the LLM is unavailable | Fixed: titles cut from the requirement text |
| D-05 | Med | Chat | Fallback ignored the question; no citation filtering | Fixed: relevance ranking, no citations when nothing is cited |
| D-06 | Med | Documents | P-IRT form generated for exempt activities (restaurants) | Fixed: documents follow the corpus; frontend hides the rest |
| D-07 | Low | Checklist | HALAL and SPT listed before OSS (NIB); "Buat dokumen" on exemption rows | Fixed |
| D-08 | Low | DB | `alembic check` failed on the HNSW index | Fixed |
| D-09 | Low | Auth | Default JWT secret accepted in any environment | Fixed: startup error outside `development` |
| D-10 | Low | Env | Stale Docker volume breaks alembic | Fixed in `backend/README.md` |
| D-11 | Info | Frontend | 404 console error on `GET /business-profile` for new users | Won't fix: the 404 is the documented "no profile yet" contract and browsers always log it |
| D-12 | Info | Backend | HTML in `business_name` was stored and printed into PDFs | Fixed: `<` and `>` rejected in name, location and description |
| D-13 | **High** | LLM | `gemini-2.5-flash` and `-flash-lite` return 404 for new keys, so chat and AI titles always fell back (online only) | Fixed: defaults `gemini-3.5-flash-lite` then `gemini-3.5-flash` |
| D-14 | **High** | LLM | Gemini 3.x rejects deadlines under 10 s ("deadline too short"), so every call failed (online only) | Fixed: 10 s floor, 20 s default total |
| D-15 | Med | Chat | Only the first 6 checklist rows (HALAL/SPT) reached the LLM, so NIB questions got "not found" | Fixed: rows ranked by relevance to the question |

D-13 to D-15 only show up with a real key, which is why the offline pass missed them.

## Verified
- Backend `pytest` 61 passed, `ruff` clean, `alembic check` clean, migrations up/down/up on pgvector.
- Frontend vitest 14 passed, `npm run lint` clean, `next build` clean.
- Live suite (`npm run test:live`) passes offline and online.
- Three personas in a real browser at 390px: KBLI match, checklist (NIB first, AI titles), documents (Uda 2, Anton 2, Sadewa 3), chat answers grounded in OSS-004 and OSS-016, no HTTP errors, no external requests, no overflow.
- Auth: forged `alg=none` JWT rejected, injection-style email rejected, CORS blocks unlisted origins, users cannot read each other's profile or documents.

## Open items for the deploy
- Set `JWT_SECRET_KEY` on the host, and update `GEMINI_CHAT_MODEL`, `GEMINI_FALLBACK_MODEL` and `LLM_TIMEOUT_SECONDS` if they are set explicitly (see `backend/README.md`).
- Check Supabase for emails that differ only by case before deploying.
- `gemini-3.5-flash` returned 503/504 during testing; it is the fallback, not the primary.
- The chat citation change (D-05) and the online checks were last run against Gemini before that final edit; the offline and live suites were re-run after it.
- `AGENTS.md` still names `gemini-2.5-flash` as the standing decision; update it to match.
