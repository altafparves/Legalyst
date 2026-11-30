# Wire Every Endpoint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Every backend endpoint is reachable from the app, and one live end-to-end suite exercises them against a real backend.

**Architecture:** Scan result: all endpoints already had a frontend caller except `POST /api/v1/chat/ask`. Add a chat client and a `/tanya` screen linked from Beranda. Add a live Playwright suite (no route mocks) and a no-Docker backend runner (SQLite) so it can run anywhere.

**Tech Stack:** Next.js 16, Playwright, FastAPI, SQLAlchemy (SQLite for the local runner).

## Endpoint map
| Endpoint | Frontend caller | Screen |
|---|---|---|
| GET /health, /health/db | `lib/health.ts` (live suite and Profil "Status server") | Profil |
| POST /auth/register, /auth/login, GET /auth/me | `lib/auth.ts` | Login, Register, Profil |
| POST, GET /api/v1/business-profile | `lib/business-profile.ts`, `business-profiler.tsx` | Onboarding, provider |
| POST /api/v1/profiler/match, GET /api/v1/kbli | `lib/profiler.ts` | Onboarding |
| POST /api/v1/compliance/checklist | `lib/compliance.ts` | Beranda, Checklist |
| POST /api/v1/chat/ask | **new** `lib/chat.ts` | **new** `/tanya` |
| POST /documents/generate, GET /documents, GET /documents/download/{type}, /download-zip | `lib/documents.ts` | Dokumen |

## Review Focus
- Chat answer must show citations and the disclaimer; empty or short question (<5 chars) is blocked client-side.
- Live suite must never point at a shared database by accident: it refuses unless `LIVE_API_URL` is set.

### Task 1: chat client + screen
- [ ] `askQuestion(question, kbliCode?)` in `lib/chat.ts`; unit test the request body.
- [ ] `components/chat-ask.tsx`, `app/(app)/tanya/page.tsx`, link from Beranda.
### Task 2: health
- [ ] `lib/health.ts` `fetchHealth()`; Profil shows "Server: Terhubung / Tidak terhubung".
### Task 3: local runner + live suite
- [ ] `backend/scripts/run_local_sqlite.py`.
- [ ] `frontend/playwright.live.config.ts`, `e2e-live/live.spec.ts`, `npm run test:live`.
### Task 4: gate and PR
