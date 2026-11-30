# Persona Rafli Fixes, Batch 2 (App Shell and Layout) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen by the user: inline, native). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Docked slim bottom nav that never covers content, bordered checklist cards, a scroll-hinted filter row, and a Beranda where the quick actions sit above the fold.

**Architecture:** Frontend-only (Next.js + Tailwind v4 tokens in `frontend/app/globals.css`). Pure logic goes to `frontend/lib` with vitest; layout behavior is asserted with Playwright (`frontend/e2e`, mocked API, viewport 360x780 and 1280x800 from `playwright.config.ts`).

**Tech Stack:** Next.js, Tailwind v4, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-persona-rafli-bugfix-design.md` (section "Batch 2").

## Global Constraints

- Mobile column max width `430px` (`Screen`); use existing tokens (`bg-bg-surface`, `border-border-subtle`, `rounded-lg`, spacing `md/lg/xl`), no new colors.
- Bottom nav: `fixed inset-x-0 bottom-0`, solid background, `border-t`, height `h-16`, `pb-[env(safe-area-inset-bottom)]`; active state = icon + label color only (no filled pill).
- Content bottom padding must clear the nav: `pb-24` plus safe area.
- Next.js dev indicator must not overlap the nav.
- Copy stays Bahasa Indonesia. No changes to legal sheet, documents or chat (Batch 3).

## Review Focus

- 360px width: nothing in the nav clips; four tabs fit and labels do not wrap.
- Desktop (1280px): nav stays a centered 430px column, not full-bleed (pre-existing `max-w-[430px]` look).
- 0 obligations and 0 done: progress bar shows 0% with no NaN / division by zero.
- Very long title or requirement text in a card or in "Berikutnya" does not break layout (clamp / wrap).
- Auth pages and onboarding without the nav keep their own bottom padding (`Screen bottomNav={false}`).

---

### Task 1: Docked bottom nav and content clearance

**Files:**
- Modify: `frontend/components/bottom-nav.tsx`, `frontend/components/screen.tsx`, `frontend/next.config.ts`
- Test: `frontend/e2e/layout.spec.ts` (new)

**Interfaces:**
- Produces: `BottomNav` keeps its export and tabs; `Screen` keeps its props.

- [ ] **Step 1: Write failing e2e** `layout.spec.ts` (reuse the API mock helpers pattern from `smoke.spec.ts`; log in, seed a business profile through the mocked `/api/v1/business-profile`, open `/`). Test `bottom nav is docked and slim`: `nav` box `y + height === viewport height`, `height <= 72`, `getComputedStyle(nav).backgroundColor` is not transparent, `borderTopWidth` is not `0px`; the active link's computed `background-color` is transparent. Test `last content clears nav`: scroll to bottom, the bottom of the last `section`/`p` element is above the nav's top.
- [ ] **Step 2: Run** `cd frontend && npx playwright test e2e/layout.spec.ts` Expected: FAIL (floating pill, gap under nav).
- [ ] **Step 3: Implement** the docked nav per Global Constraints; keep it centered with `mx-auto max-w-[430px]` and `border-x` hidden on mobile. `Screen`: replace `pb-[120px]` with `pb-[calc(6rem+env(safe-area-inset-bottom))]`. `next.config.ts`: `devIndicators: false`.
- [ ] **Step 4: Run** the e2e again. Expected: PASS on both projects.
- [ ] **Step 5: Commit** `feat(ui): docked slim bottom nav and content clearance`

### Task 2: Checklist cards and filter row

**Files:**
- Modify: `frontend/components/checklist-item.tsx`, `frontend/app/(app)/dashboard/compliance-checklist.tsx`
- Test: `frontend/e2e/layout.spec.ts`

**Interfaces:**
- Consumes: nothing new from Task 1.

- [ ] **Step 1: Failing e2e** on `/dashboard`: each checklist `li` has `border-top-width > 0` and a background different from the page; the filter group has a non-`none` computed `mask-image` (right fade) and `overflow-x` auto; the "Tandai selesai" button of the last card is above the nav top after scrolling to the bottom.
- [ ] **Step 2: Run** `npx playwright test e2e/layout.spec.ts -g dashboard` Expected: FAIL.
- [ ] **Step 3: Implement.** Open and done items become cards (`rounded-lg border border-border-subtle bg-bg-surface p-lg`); the `ul` uses `space-y-md` instead of `divide-y`. Filter row gets `[mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]` plus `scrollbar-none` and `pr-xl` so the last chip can scroll fully into view.
- [ ] **Step 4: Run** e2e. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): bordered checklist cards and scroll-hinted filter chips`

### Task 3: Beranda layout

**Files:**
- Create: `frontend/lib/checklist-progress.test.ts` additions (file `frontend/lib/checklist-progress.ts` exists; extend it)
- Modify: `frontend/lib/checklist-progress.ts`, `frontend/app/(app)/page.tsx`
- Test: `frontend/e2e/layout.spec.ts`

**Interfaces:**
- Produces: `progressPercent(done: number, total: number): number` (integer 0 to 100; returns 0 when `total <= 0`).

- [ ] **Step 1: Failing tests.** vitest: `progressPercent(5, 21) === 24`, `progressPercent(0, 0) === 0`, `progressPercent(3, 2) === 100` (clamped). e2e on `/` at 360x780: the "Tanya soal aturan" link's bottom is inside the first viewport (`y + height < 780`); a `role="progressbar"` exists with `aria-valuenow`; each "Berikutnya" item has a border and its summary has `-webkit-line-clamp: 1`.
- [ ] **Step 2: Run** `npx vitest run lib/checklist-progress.test.ts && npx playwright test e2e/layout.spec.ts -g beranda` Expected: FAIL.
- [ ] **Step 3: Implement.** `progressPercent` in `lib/checklist-progress.ts`. `page.tsx`: after the Kemajuan card add a `grid grid-cols-2 gap-md` with two compact link cards (Tanya soal aturan, Dokumen siap dibuat; icon above label); progress bar (thin rounded track, `role="progressbar"`, `aria-valuenow/min/max`, `aria-label="Kemajuan kewajiban"`) above "Lihat checklist"; "Berikutnya" items become bordered white cards with title and `line-clamp-1` of `requirement_text` instead of the full "Dasar hukum" line. Remove the old two full-width links at the bottom.
- [ ] **Step 4: Run** vitest, e2e, `npx tsc --noEmit` (known stale `.next/types` wireframe errors are pre-existing), and `npx eslint app components lib`. Expected: PASS apart from the known tsc noise.
- [ ] **Step 5: Commit** `feat(ui): Beranda quick actions above the fold, progress bar, card list`

---

## Batch gate

- [ ] `cd frontend && npx vitest run` and `npx playwright test` green on both projects.
- [ ] Visual check with Playwright MCP screenshots at 390x844 of `/`, `/dashboard`, `/tanya` (nav docked, nothing leaking below, quick actions visible).
- [ ] Final whole-branch review (most capable model), fix pass for Critical/Important, then push and PR against `dev` (base branch of Batch 1 PR #145 until it merges).
