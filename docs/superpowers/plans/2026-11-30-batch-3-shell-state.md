# Batch 3: Shell and state

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Land #108 T09, #109 T10, #110 T11, #111 T12, #112 T13.
**Spec:** `docs/superpowers/plans/2026-11-30-figma-ui-adoption.md` sections T09-T13 (interfaces as written there).
**Stacked on:** batch 2 (PR #134). Staging: feat -> dev -> main.

## Review Focus
- Logged out, `/` redirects to `/login` (smoke test asserts it). Until S05 (#118) lands, `/` still shows the old marketing page after login, and login no longer goes to `/onboarding` by itself. Interim only.
- Old `sessionStorage` profile without `businessName`/`location` still loads (T12).
- 404 from `GET /api/v1/business-profile` gives `null`, not an error (unit test).
- Generating documents no longer resets the business name (`profileToApiBody`, unit test).
- `groupObligations`: done beats needs-verification; track filter; empty input (unit tests).

### Tasks (gate: lint, vitest, build, playwright)
- [x] T09 disclaimer one-liner, `CitationBadge` on `Chip`
- [x] T10 `Screen`, app layout drops `Nav`, always `BottomNav`
- [x] T11 protect `/`, post-login and authed redirect to `/`
- [x] T12 `lib/business-profile.ts`, provider hydration via it, `syncAndGenerateDocuments` uses `profileToApiBody`
- [x] T13 `useChecklist`, `groupObligations`
