# Batch 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Land the five tickets every other Figma-adoption ticket depends on.

**Architecture:** Tokens, fonts and icon first (frontend), Vitest for lib tests, one tiny hook, one additive backend column. No screen changes, so nothing user-visible breaks.

**Tech Stack:** Next.js 16, Tailwind 4, `next/font/google`, `material-symbols`, Vitest 3 (Vitest 5 conflicts with `@types/node@20`), FastAPI, Alembic.

**Spec:** `docs/superpowers/plans/2026-11-30-figma-ui-adoption.md` (sections B01, T01, T02, T03, T14) and `docs/design/DESIGN.md`.

## Branching (staging)

`feat/*` -> PR into `dev` -> after QA on `dev`, PR `dev` -> `main`. Nothing goes to `main` directly. One PR per batch of 5 tickets.

## Batches (priority order, by dependency)

| Batch | Issues | Why now |
|---|---|---|
| 1 Foundation | #100 T01, #101 T02, #102 T03, #113 T14, #128 B01 | Blocks all others |
| 2 Components | #103 T04, #104 T05, #105 T06, #106 T07, #107 T08 | Needs batch 1 |
| 3 Shell and state | #108 T09, #109 T10, #110 T11, #111 T12, #112 T13 | Needs batch 2 |
| 4 Auth, onboarding, backend docs | #114 S01, #115 S02, #116 S03, #117 S04, #129 B02 | Needs batch 3 |
| 5 Home and checklist | #118 S05, #119 S06, #120 S07, #121 S08, #124 S11 | |
| 6 Documents, cleanup, QA | #122 S09, #123 S10, #125 X01, #126 X02, #127 epic | Last |

## Global Constraints

- No Azure, no Supabase client or Gemini/Meta calls in the frontend (AGENTS.md).
- Tokens copied from DESIGN.md, not retyped. Old shadcn variables stay as aliases until X01.
- CI gate: `cd frontend && npm run lint && npm test && npm run build`; backend `ruff check . && pytest`.

## Review Focus

- Existing unmigrated screens still render (legacy aliases point at new tokens).
- `location` omitted from old clients: POST without it returns `null`, existing rows stay valid.
- 256-character `location` returns 422, empty string stored as `null`.
- Fonts missing at build time must not fail the build (`next/font` falls back).
- Migration downgrade is clean.

### Task 1: #100 + #101 Tokens, fonts, icon, type styles
**Files:** Modify `frontend/app/globals.css`, `frontend/app/layout.tsx`, `frontend/package.json`; create `frontend/components/ui/icon.tsx`.
**Produces:** `bg-bg-page` etc., `p-lg`, `rounded-pill`, `shadow-sheet`, `text-h1`..`text-label`, `Icon({ name, className?, filled? })`. Font CSS vars `--nf-heading`, `--nf-body` (not `--font-*`, which would self-reference inside `@theme`).
- [x] Add primitives, semantic tokens, spacing, radius, shadow; alias legacy shadcn names.
- [x] Load Bricolage Grotesque and Atkinson Hyperlegible Next via `next/font/google`; import `material-symbols/rounded.css`.
- [x] Verify: `npm run build` passes.

### Task 2: #102 Vitest
**Files:** `frontend/vitest.config.ts`, `frontend/lib/utils.test.ts`, `.github/workflows/ci.yml`.
- [x] Test `cn("a", false && "b", "c") === "a c"`; add `npm test` to CI after lint.
- [x] Verify: `npm test` 1 passed.

### Task 3: #113 useCurrentUser
**Files:** `frontend/lib/auth.ts` (`fetchMe`), `frontend/lib/use-current-user.ts`.
**Produces:** `useCurrentUser(): { email: string | null; status: "loading" | "done" | "error" }`; mock mode returns `done` with null email.
- [x] Verify: lint and build pass.

### Task 4: #128 Store business location
**Files:** `backend/app/models.py`, `schemas.py`, `services/business_profile.py`, new Alembic revision (`down_revision = "2a8f4c1e9b01"`), `backend/tests/test_business_profile.py`.
- [x] Tests: round trip, absent -> null, update, blank -> null, 256 chars -> 422.
- [x] Verify: `ruff check . && pytest tests/test_business_profile.py`; alembic upgrade/downgrade.
