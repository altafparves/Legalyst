# Responsive Desktop Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every Legalyst screen responsive so that at >=1024px it matches the Figma "Desktop 1440" page (sidebar shell, hero stat, table checklist, split auth), while <1024px stays exactly as the current mobile UI.

**Architecture:** One breakpoint, Tailwind `lg` (1024px). Mobile classes are untouched; desktop behavior is added with `lg:` utilities only. One `AppNav` component is both the mobile bottom nav and the desktop left sidebar (same `nav[aria-label="Menu utama"]` landmark, so existing e2e selectors keep working). The `(app)` layout becomes a client `AppShell` that offsets content by the sidebar width and drops the sidebar on `/onboarding`.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4 (tokens in `app/globals.css`), Playwright e2e (projects `mobile-360`, `desktop-1280`), Vitest for pure logic.

**Spec:** Figma file `GpKZlLSKejLO58h1YABGJn`, page "Desktop 1440" (node 263:441). Screens: 08 Beranda 264:463, 09 Checklist 265:536, 11 Dokumen 265:737, 01 Masuk 268:705, 03 Daftar 268:756, 04 Ceritakan usaha 268:814, 06 Pilih jenis usaha 268:876, 12 Tanya 270:831, 14 Profil 270:927.

## Global Constraints

- Breakpoint: `lg` (>=1024px) only. No `md`/`xl` variants, no new media queries in CSS.
- Design tokens only (existing `bg-*`, `text-*`, `border-*`, `spacing-*`, `radius-*`, type utilities). No hex colors, no new dependencies.
- Sidebar 264px wide, bg `bg-bg-inverse`, active item gold pill (`bg-bg-accent text-text-on-accent`), inactive text `text-text-on-inverse`.
- Main content: `lg:px-4xl lg:pt-3xl`, max width 1176px, content offset `lg:pl-[264px]`.
- Hero numbers (88px on Beranda, 56px on Profil, 60px auth headline) use `font-heading font-bold` with arbitrary `text-[Npx]` size (no text style exists above 32px).
- UI copy is Indonesian. Sidebar gains a "Tanya aturan" item (desktop only; mobile keeps 4 tabs).
- No hardcoded Azure etc. (unchanged project rules). Do not change API/lib logic.
- Mobile (<1024px) rendering must not change; the existing e2e suite must stay green on `mobile-360`.

## Review Focus

- 1024px exactly and 1023px: sidebar appears at 1024, bottom nav at 1023 (test both widths).
- Very long obligation title / citation in the desktop table row: must wrap, not overflow the row.
- Zero obligations, loading and error states at desktop: still render without table header artifacts.
- `/onboarding` at desktop: no sidebar, content not offset by 264px.
- Dialog sheet (legal basis) on desktop: centered, not full-width bottom sheet.

---

### Task 1: Responsive app shell (AppNav + AppShell + Screen + TopBar)

**Files:**
- Create: `frontend/components/app-nav.tsx` (replaces `bottom-nav.tsx`; delete the old file)
- Create: `frontend/components/app-shell.tsx`
- Modify: `frontend/app/(app)/layout.tsx`, `frontend/components/screen.tsx`, `frontend/components/top-bar.tsx`
- Modify: `frontend/e2e/layout.spec.ts` (bottom-nav tests only run on `mobile-360`)
- Create: `frontend/e2e/desktop.spec.ts`

**Interfaces:**
- Produces: `AppNav()` client component; `AppShell({children})`; `Screen({children, bottomNav?})` unchanged signature, now `lg:max-w-[1176px] lg:px-4xl lg:pt-3xl lg:pb-4xl`; `TopBar variant="brand"` gets `lg:hidden`, `variant="back"` unchanged.

- [ ] **Step 1: Write failing e2e** in `e2e/desktop.spec.ts` (copy `seed()` from `layout.spec.ts`; run only when `test.info().project.name === "desktop-1280"`, skip otherwise): at 1280 the `Menu utama` nav is `position: fixed`, left 0, width 264, has links Beranda/Checklist/Dokumen/Tanya aturan/Profil, the `main` content left edge >= 264; at viewport 1023 the nav is docked at the bottom (box.y+height == viewport height) and has no "Tanya aturan" link visible; on `/onboarding` at 1280 there is no `Menu utama` nav visible.
- [ ] **Step 2: Run** `npx playwright test e2e/desktop.spec.ts --project=desktop-1280`. Expected: FAIL.
- [ ] **Step 3: Implement** `AppNav` (tabs: Beranda `/` home, Checklist `/dashboard` checklist, Dokumen `/documents` description, Tanya aturan `/tanya` forum with `hidden lg:flex`, Profil `/profil` person). Mobile classes are the current `BottomNav` classes; at `lg:` the nav becomes `lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[264px] lg:max-w-none lg:flex-col lg:border-0 lg:bg-bg-inverse lg:p-xl`, with a `lg:block hidden` "Legalyst" wordmark (`text-h3 text-text-on-inverse`) above the list; list becomes `lg:flex-col lg:h-auto lg:gap-xs`; each link becomes `lg:flex-row lg:justify-start lg:gap-md lg:rounded-md lg:px-lg lg:py-md`; active = `lg:bg-bg-accent lg:text-text-on-accent`, inactive = `lg:text-text-on-inverse`. The `sm:border-x`/`max-w-[430px]` mobile classes must be neutralized with `lg:border-x-0 lg:max-w-none lg:mx-0`. Add a "Usaha Anda" footer card at `lg:` only if `useBusinessProfile()` has a profile (name + KBLI code, `text-body-2`, `text-text-on-inverse`).
- [ ] **Step 4:** `AppShell` is a client component: renders `<div className="flex min-h-screen flex-col bg-bg-page">`, `<main className={cn("flex-1", showNav && "lg:pl-[264px]")}>{children}</main>` and `{showNav && <AppNav/>}` where `showNav = pathname !== "/onboarding"` (on `/onboarding` mobile still needs the bottom nav, so instead pass `desktopHidden` and add `lg:hidden` to AppNav; AppNav takes `className`). `(app)/layout.tsx` wraps in `BusinessProfileProvider` > `AppShell` > `RequireAuth`.
- [ ] **Step 5:** Edit `Screen`: add `lg:max-w-[1176px] lg:px-4xl lg:pt-3xl lg:pb-4xl lg:gap-2xl` and, when `bottomNav`, keep `pb` mobile calc but `lg:pb-4xl`. `TopBar` brand header gets `lg:hidden`.
- [ ] **Step 6:** In `layout.spec.ts` wrap the two `bottom nav` tests and the nav-clearance assertions with `test.skip(({}, testInfo) => testInfo.project.name !== "mobile-360")`. In `batch3.spec.ts` (line ~142) guard the `nav.y` clearance assertion the same way.
- [ ] **Step 7: Run** `npx playwright test --project=mobile-360` and `--project=desktop-1280`. Expected: PASS (existing suites + new desktop spec).
- [ ] **Step 8: Commit** `feat(frontend): responsive app shell with desktop sidebar`.

### Task 2: Auth split layout (Masuk, Daftar)

**Files:**
- Modify: `frontend/app/(auth)/layout.tsx`, `frontend/components/auth-form.tsx`
- Test: `frontend/e2e/desktop.spec.ts`

**Interfaces:** Consumes `Screen` (Task 1). Auth layout at `lg:` = two columns: left brand panel 640px (`bg-bg-inverse`, headline `font-heading text-[60px] leading-[64px] font-bold text-text-on-inverse` "Urus izin usaha, tanpa pusing." + 3 feature lines with `Icon`: "Checklist kewajiban otomatis", "Dasar hukum yang jelas", "Dokumen siap diunduh"), right column centered form max 440px.

- [ ] **Step 1: Failing test:** at 1280, `/login` shows a brand panel (`getByTestId("auth-brand")`) with width ~640 and the form `getByRole("button", {name: "Masuk"})` is to the right of it; at 360 the brand panel is not visible.
- [ ] **Step 2:** Run it, expect FAIL.
- [ ] **Step 3:** Implement the panel in `(auth)/layout.tsx` (`hidden lg:flex` with `data-testid="auth-brand"`), form column `lg:flex lg:items-center lg:justify-center`. In `auth-form.tsx` hide the in-form `h1` title duplicate? No: keep h1 in the form (accessibility); at `lg:` the brand headline is a `<p>` (not a heading). Brand `TopBar` is `lg:hidden` already.
- [ ] **Step 4:** Run tests; expect PASS. Commit `feat(frontend): split auth layout on desktop`.

### Task 3: Onboarding (Ceritakan usaha, Pilih jenis usaha)

**Files:** Modify `frontend/app/(app)/onboarding/page.tsx`, `frontend/components/business-profiler.tsx`, `frontend/components/kbli-candidate.tsx`; Test `frontend/e2e/desktop.spec.ts`.

- [ ] **Step 1: Failing test:** mocked profiler API (see `smoke.spec.ts` for the route mock) at 1280: `/onboarding` describe step shows form card and the aside containing "Contoh cepat" side by side (aside box.x > form box.x + form width); pick step shows 3 KBLI radios in one row (same `y`).
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** `onboarding/page.tsx`: `Screen` content wrapped `lg:mx-auto lg:max-w-[1040px]`. Describe step: `lg:grid lg:grid-cols-[1fr_340px] lg:gap-2xl`, form in a card (`lg:rounded-lg lg:bg-bg-surface lg:p-2xl lg:shadow-sheet`), "Contoh cepat" block moves into an `aside` (`lg:order-last`, stays inline on mobile via normal flow), `Tab` chips unchanged. Pick step: radiogroup `lg:grid lg:grid-cols-3 lg:gap-lg`, candidate rows `lg:h-full lg:rounded-lg lg:border lg:border-border-subtle` and action buttons `lg:w-auto lg:self-start`. Back TopBar remains.
- [ ] **Step 4:** Run, expect PASS. Commit `feat(frontend): desktop onboarding layout`.

### Task 4: Beranda (hero stat + tiles)

**Files:** Modify `frontend/app/(app)/page.tsx`; Test `frontend/e2e/desktop.spec.ts`, keep `layout.spec.ts` beranda tests green.

- [ ] **Step 1: Failing test:** at 1280 with 7 obligations and 2 done, the hero card shows "2 dari 7" in a heading-font element with font-size >= 56px, and three stat tiles with the labels "Perlu dikerjakan", "Perlu dicek", "Selesai" and counts matching `groupObligations`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** In the progress section add (desktop-only, `hidden lg:block`) the big stat `<p className="font-heading text-[88px] leading-none font-bold">{doneCount} dari {total}</p>` inside a `lg:bg-bg-inverse lg:text-text-on-inverse` card; keep the existing mobile text and progressbar (progressbar stays one element so existing tests pass; on `lg` recolor track `lg:bg-bg-inverse-deep` and fill `lg:bg-bg-accent`). Add stat tiles row `hidden lg:grid lg:grid-cols-3 lg:gap-lg` using counts `groups.todo/verify/finished.length` (compute from `groupObligations(obligations, done)`) with tiles `bg-bg-accent`/`bg-bg-caution`/`bg-bg-success` and matching `text-on-*`. Below: `lg:grid lg:grid-cols-[1fr_320px] lg:gap-xl` with "Berikutnya" list and the two quick-action links stacked.
- [ ] **Step 4:** Run full e2e both projects; PASS. Commit `feat(frontend): desktop beranda with hero stat`.

### Task 5: Checklist table

**Files:** Modify `frontend/app/(app)/dashboard/compliance-checklist.tsx`, `frontend/components/checklist-item.tsx`, `frontend/components/ui/sheet.tsx`; Test `frontend/e2e/desktop.spec.ts`.

- [ ] **Step 1: Failing test:** at 1280 `/dashboard` shows a column header row (`role="presentation"` div with text "Kewajiban", "Dasar hukum", "Status", "Aksi") and each row is a single-line grid (all of row's title and `Tandai selesai` button share overlapping y-range); with a very long title the row grows but the page has no horizontal scroll (`scrollWidth <= clientWidth`). Opening a citation shows the dialog centered (dialog panel `box.x > 100` and width <= 560).
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** `ChecklistItem` todo/verify rows: `lg:grid lg:grid-cols-[minmax(0,1fr)_260px_140px_auto] lg:items-center lg:gap-lg lg:rounded-md lg:p-lg`, citation + status pill (new `StatusPill` inline: "Perlu dikerjakan"/"Perlu dicek"/"Selesai", Chip tones caution/neutral/success) as separate grid cells, buttons last cell. Done rows keep current markup with `lg:` grid cells. Add the header row in `compliance-checklist.tsx` (`hidden lg:grid` same template, `text-label uppercase text-text-secondary`, `aria-hidden`). Filter chips container: at `lg:` remove mask/negative margins (`lg:mask-none lg:mx-0 lg:px-0 lg:flex-wrap`). Group titles and "Generate Dokumen" button: `lg:w-auto lg:self-start`. `Sheet`: add `lg:m-auto lg:mt-auto` on dialog and `lg:rounded-xl lg:max-w-[560px]` on panel, handle hidden at `lg:`.
- [ ] **Step 4:** Run full e2e; PASS. Commit `feat(frontend): desktop checklist table and centered sheet`.

### Task 6: Dokumen

**Files:** Modify `frontend/components/documents-view.tsx`, `frontend/components/document-row.tsx`; Test `frontend/e2e/desktop.spec.ts`.

- [ ] **Step 1: Failing test:** at 1280 with 3 ready docs (reuse documents mock from `smoke.spec.ts`), the three `listitem`s render in one row (same y) as cards, and "Unduh semua (.ZIP)" sits in the header area (y < first card y).
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** List `ul` becomes `lg:grid lg:grid-cols-3 lg:gap-lg lg:divide-y-0 lg:border-b-0`; `DocumentRow` li gets `lg:rounded-lg lg:border lg:border-border-subtle lg:bg-bg-surface lg:p-xl`. Header: wrap h1/intro and the zip button row in `lg:flex lg:items-end lg:justify-between`; the ZIP button is `lg:w-auto`. "Langkah berikutnya" section: `lg:grid lg:grid-cols-3` for the steps if `NEXT_STEPS` is a list (otherwise leave).
- [ ] **Step 4:** Run; PASS. Commit `feat(frontend): desktop documents grid`.

### Task 7: Tanya aturan + Profil

**Files:** Modify `frontend/components/chat-ask.tsx`, `frontend/app/(app)/tanya/page.tsx`, `frontend/app/(app)/profil/page.tsx`; Test `frontend/e2e/desktop.spec.ts`.

- [ ] **Step 1: Failing test:** at 1280 after asking a question (mock from `batch3.spec.ts`), the "Dasar hukum" list is in an aside right of the answer (`x` greater); Profil shows "Usaha Anda" and "Akun" cards side by side (same y).
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** `ChatAsk` root: `lg:grid lg:grid-cols-[1fr_380px] lg:gap-xl lg:items-start`; the question form and answer in column 1, `Dasar hukum` block moves to `lg:` column 2 (render sources block as a sibling `aside` after the answer section; on mobile it stays below). Keep `getByRole("link", {name: /Buka sumber resmi/})` working (assertions in batch3 count `li` in answer: keep sources inside the `section[aria-label="Jawaban"]` and use `lg:contents`/grid inside it). Tanya page: TopBar back title hidden at `lg:` and an `h1` "Tanya aturan" shown (`hidden lg:block text-h1`). Profil: sections wrapped in `lg:grid lg:grid-cols-2 lg:gap-xl`, each section `lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet`.
- [ ] **Step 4:** Run full e2e both projects; PASS. Commit `feat(frontend): desktop tanya and profil layouts`.

### Task 8: Verify and screenshot

- [ ] **Step 1:** `cd frontend && npm run lint && npm test && npx tsc --noEmit`. Expect clean.
- [ ] **Step 2:** `npx playwright test` (kill any stale server on 3100 first). Expect all PASS.
- [ ] **Step 3:** Run `npm run dev`, take screenshots at 1440, 1024, 390 of `/login`, `/register`, `/onboarding`, `/`, `/dashboard`, `/documents`, `/tanya`, `/profil` and compare against the Figma screens; fix deviations.
- [ ] **Step 4:** Commit any fixes `fix(frontend): desktop polish`.
