# Batch 5: Beranda, Checklist, Dasar hukum, Profil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Ship S05 Beranda (#118), S06 checklist header/tabs/empty (#119), S07 grouped rows (#120), S08 Dasar hukum sheet (#121), S11 Profil (#124).

**Architecture:** Pages stay thin; shared pure helpers in `lib/` (tested with Vitest); new components in `components/`. `BusinessProfileProvider` gains `ready` so "no profile" redirects do not fire while the API profile is still loading.

**Tech Stack:** Next.js 16 App Router, Tailwind 4 tokens, Vitest, Playwright.

**Spec:** `docs/superpowers/plans/2026-11-30-figma-ui-adoption.md` (S05, S06, S07, S08, S11).

## Global Constraints
Tokens only (no raw hex/slate/emerald/amber), `<Icon />`, text >= 12px, targets >= 44px, Bahasa Indonesia "Anda", no em-dashes, sample data "Contoh".

## Review Focus
- Logged-in user, empty sessionStorage, profile exists on the API: no redirect to /onboarding (provider `ready`).
- Mock mode: Beranda label prefixed "CONTOH · ".
- Missing location: KBLI line drops the trailing part; Profil shows "-".
- Long business name truncates at 390px.

### Task 1: helpers (`lib/checklist-groups.ts`, `lib/business-profile.ts`)
- Produces: `TRACK_TAG: Record<ObligationTrack,string>`, `hasDocument(o: Obligation): boolean` (OSS, PIRT, HALAL have a generated document; SPT does not), `kbliLine(p: BusinessProfile): string`.
- [ ] Tests: `kbliLine` with and without location; `hasDocument` per track.
- [ ] Implement; run `npx vitest run`.

### Task 2: provider `ready` flag
- [ ] `useBusinessProfile()` returns `ready`: hydrated, and no pending API fetch for the current token.

### Task 3: shared loading/error (`components/checklist-status.tsx`) + S05 Beranda
- [ ] `ChecklistLoading` (LoadingSteps, timer) and `ChecklistError({onRetry})`.
- [ ] Rewrite `app/(app)/page.tsx`.

### Task 4: S06 + S07 + S08
- [ ] `components/checklist-item.tsx`, `components/legal-sheet.tsx`, rewrite `dashboard/compliance-checklist.tsx`, drop `ComplianceStepper` from `dashboard/page.tsx`.

### Task 5: S11 Profil
- [ ] Rewrite `app/(app)/profil/page.tsx`.

### Task 6: gate
- [ ] Update smoke test; `npm run lint && npx vitest run && npm run build && npx playwright test`.
