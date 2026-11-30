# Figma UI Adoption Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stock-shadcn frontend with the Figma mobile design (14 screens, 8 new components) without changing backend contracts.

**Architecture:** Tokens and fonts first, then small shared UI components, then app shell and state hooks, then one task per screen. Routes keep their names (`/onboarding`, `/dashboard`, `/documents`); `/` becomes the logged-in Beranda and `/profil` is new. Every screen task is independent once its listed dependencies are merged, so tasks can be handed to different devs.

**Tech Stack:** Next.js 16.3.5 (App Router), React 19, Tailwind 4, `material-symbols`, `next/font`, Vitest (added in T03).

**Spec:** `docs/design/DESIGN.md` and Figma file `GpKZlLSKejLO58h1YABGJn`, page "Main playground" (https://www.figma.com/design/GpKZlLSKejLO58h1YABGJn/Legalyst?node-id=117-214). Each task names its Figma node.

## Global Constraints

- Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing Next.js code (`frontend/AGENTS.md`: this Next.js has breaking changes).
- Mobile 390 only. No desktop layout, no dark mode. On wide screens, center a column of `max-w-[430px]`.
- Use only tokens from `docs/design/DESIGN.md`. No raw hex, no `slate-*`, `emerald-*`, `amber-*`, `blue-*` classes in migrated files.
- Fonts: Bricolage Grotesque (headings), Atkinson Hyperlegible Next (body). Icons: Material Symbols Rounded via `<Icon />` (T02). Remove `lucide-react` usage in migrated files.
- Text minimum 12px, body 14px. Touch targets at least 44px.
- Solid colors only (no pastel tints, no gradients). No left-bar cards. Lists use divider rows, not bordered cards.
- Copy is Bahasa Indonesia, "Anda", no em-dashes. Sample data labelled "Contoh". Citation placeholder: `PP No. XX Tahun XXXX, Pasal XX`. Never invent regulation numbers.
- UI names: Perlu dicek sendiri, Dasar hukum, Pilih sendiri, Catatan penting, Buat dokumen.
- AGENTS.md: no Azure, no Supabase client in frontend, no Gemini or Meta calls from the browser.
- CI gate for every task: `cd frontend && npm run lint && npm run build` (plus `npm test` after T03).
- Visual check for every screen task: run `npm run dev`, open the route at 390px wide, compare with the Figma node. Attach a screenshot to the PR.

## Screen Map (Figma to code)

| Figma screen (node) | Route | Current file | Gap |
|---|---|---|---|
| 01 Masuk (214:131), 02 Masuk error (214:166) | `/login` | `components/auth-form.tsx`, `app/(auth)/layout.tsx` | Restyle; add brand tagline; server error shown as top message; field errors use Input error state. |
| 03 Daftar (214:200) | `/register` | same | Back top bar, helper text under password, disclaimer line. |
| 04 Ceritakan usaha (215:150) | `/onboarding` step `describe` | `components/business-profiler.tsx` | New fields Nama usaha and Lokasi usaha above the description (added to Figma on 2026-11-30), Textarea component, word counter text, Tab chips for examples, button "Cari jenis usaha". |
| 05 Mencari (215:186) | `/onboarding` step `searching` | none (inline spinner) | New full-screen pending step with 3 Loading Steps and "Ubah cerita". |
| 06 Pilih jenis usaha (215:215) | `/onboarding` step `pick` | inline list in `business-profiler.tsx` | New KBLI Candidate component, Dipilih state, "Pilih sendiri" entry, "Lanjut ke checklist". |
| 07 Pilih sendiri (215:268) | `/onboarding` step `manual` | `components/kbli-manual-search.tsx` | Full step, low-match explanation, search field plus result rows. |
| 08 Beranda (216:222) | `/` | `app/(app)/page.tsx` (public marketing page) | Becomes logged-in summary: progress, next obligations, documents ready. Needs shared checklist hook and profile hydration. |
| Checklist (127:6), 09 Checklist kosong (216:281) | `/dashboard` | `app/(app)/dashboard/*` | Progress header, track tabs, three groups (Perlu dikerjakan, Perlu dicek sendiri, Selesai), per-item "Buat dokumen". |
| 10 Dasar hukum (216:310) | `/dashboard` sheet | `components/citation-badge.tsx` (plain badge) | New bottom sheet opened from the legal chip. |
| 11 Buat dokumen (218:329) | `/documents` | `components/documents-view.tsx` | Document Row list, ZIP button, next steps. |
| 12 Sedang dibuat (218:396), 13 Gagal (218:450) | `/documents` | same (only page-level states) | Per-row states, polling, per-row retry. |
| 14 Profil (218:513) | `/profil` (new) | none; logout lives in `nav.tsx` and `bottom-nav.tsx` | New page; email from `GET /auth/me`. |

**Data gaps found (Figma shows data the code does not have):**
- Business name: backend `business_profiles.business_name` exists but the frontend never sent it, so every profile is saved as "Usaha UMKM Saya". **Decided (2026-11-30):** collect it in step 04 (field "Nama usaha", required) and send it everywhere the profile is upserted. `syncAndGenerateDocuments` in `lib/documents.ts` also upserts the profile and would overwrite the name with the default, so T12 fixes it.
- Location ("Sleman"): no field in code or backend. **Decided (2026-11-30):** store it. Free text "kota atau kabupaten", required in step 04. It feeds the document templates (OSS and PIRT forms name the business address and area), and the "Izin lokasi usaha" obligation. Old profiles have `location = null`; UI shows "-". Backend work is B01 (API) and B02 (documents).
- Mark-as-done: Figma checklist rows have no "Tandai selesai" control, but the current app has a working toggle (`useChecklistProgress`). **Decided:** keep the toggle as an outline "Tandai selesai" action.
- Low-match threshold: **Decided:** below 0.5 top confidence goes straight to "Pilih sendiri".
- Profile only lives in `sessionStorage` (`legalyst_business_profile`); a returning user on a new device has none. `GET /api/v1/business-profile` already exists. T12 uses it.

## Review Focus

- Logged-in user with no profile opens `/`: expected redirect to `/onboarding`, not a blank or crashed Beranda (S05).
- Returning user with empty `sessionStorage`: expected profile loaded from the API, no re-onboarding (T12).
- No `NEXT_PUBLIC_API_BASE_URL` (mock mode): every screen still renders with sample data (S05, S07, S10).
- Token expires mid-session on `/documents`: expected redirect to `/login?expired=1`, as today (S09).
- Long business name or description (100+ characters), or an older profile with no location: expected truncation or "-", no horizontal scroll at 390px (S05, S11).

---

### B01: Store business location in the profile API

**Labels:** backend
**Depends on:** none
**Files:** Modify `backend/app/models.py` (`BusinessProfile`), `backend/app/schemas.py` (`BusinessProfileUpsertRequest`, `BusinessProfileResponse`), `backend/app/services/business_profile.py` (create, update, `to_business_profile_response`). Create `backend/alembic/versions/<rev>_add_location_to_business_profiles.py` (`down_revision = "2a8f4c1e9b01"`). Test: `backend/tests/test_business_profile.py`.

**Produces:** `location: str | None` (max 255, free text such as "Sleman, DI Yogyakarta") on `POST` and `GET /api/v1/business-profile`. Nullable column so existing rows stay valid. Request field is optional (`default=None`); the frontend makes it required in the form.

- [ ] Write failing tests: POST with `location` then GET returns the same value; POST without `location` returns `null`; a second POST updates it; a 256-character value returns 422.
- [ ] Add the model column, Alembic migration (upgrade and downgrade), schema fields, and service mapping. Strip whitespace; store `None` for an empty string.
- [ ] If an OpenAPI snapshot or contract doc is checked in (see #83), update it.
- [ ] Verify: `cd backend && ruff check . && pytest tests/test_business_profile.py -v` passes; `alembic upgrade head` then `alembic downgrade -1` runs clean on a local database.
- [ ] Commit: `feat(api): store business location`

### B02: Print location and name in generated documents

**Labels:** backend
**Depends on:** B01
**Files:** Modify `backend/app/services/documents.py` (lines that already print `profile.business_name`, near the "Nama Usaha" rows). Test: `backend/tests/test_documents.py`.

- [ ] Write failing test: generating documents for a profile with `location="Sleman, DI Yogyakarta"` produces PDFs whose text contains "Lokasi Usaha" and the location (extract text from the PDF bytes the same way existing tests do); a profile with `location=None` prints "-" and still generates.
- [ ] Add a "Lokasi Usaha" row wherever "Nama Usaha" is printed (OSS statement and the PIRT form). Reuse `_sanitize_latin1`.
- [ ] Verify: `cd backend && ruff check . && pytest tests/test_documents.py -v` passes.
- [ ] Commit: `feat(documents): print business location`

### T01: Design tokens in globals.css

**Labels:** frontend, design
**Depends on:** none
**Files:** Modify `frontend/app/globals.css`

**Produces:** Tailwind utilities named after DESIGN.md tokens: `bg-bg-page`, `bg-bg-inverse`, `text-text-primary`, `text-text-on-inverse`, `border-border-subtle`, `p-lg`, `gap-xl`, `rounded-md`, `rounded-pill`, `shadow-sheet`.

- [ ] Add primitives from DESIGN.md "Primitif" as CSS variables in `:root`.
- [ ] Add semantic color tokens (`--color-bg-page` ... `--color-border-accent`), spacing (`--spacing-2xs` ... `--spacing-5xl`), radius (`--radius-sm` 8, `md` 12, `lg` 20, `xl` 28, `pill` 999) and `--shadow-sheet` (navy/900 at 14%, offset upward) inside `@theme`. Values are copied from DESIGN.md, not retyped from memory.
- [ ] Keep the old shadcn variables (`--background`, `--primary`, `--card`, `--muted`, `--border`, `--input`, `--destructive`, `--ring`) but point them at the new tokens so unmigrated screens keep working: background to bg-page, foreground to text-primary, card to bg-surface, primary to bg-inverse, primary-foreground to text-on-inverse, muted to bg-sunken, muted-foreground to text-secondary, border to border-subtle, input to border-default, destructive to bg-danger, ring to border-strong.
- [ ] Verify: `npm run build` passes. In dev, Playwright `getComputedStyle(document.body).backgroundColor` on `/login` returns `rgb(245, 238, 223)`.
- [ ] Commit: `feat(ui): add Legalyst design tokens`

### T02: Fonts, icons and type styles

**Labels:** frontend, design
**Depends on:** T01
**Files:** Modify `frontend/app/layout.tsx`, `frontend/app/globals.css`, `frontend/package.json`. Create `frontend/components/ui/icon.tsx`.

**Produces:** `Icon({ name: string; className?: string; filled?: boolean }): JSX.Element` and text utilities `text-h1`, `text-h2`, `text-h3`, `text-subtitle-1`, `text-subtitle-2`, `text-body-1`, `text-body-1-semibold`, `text-body-2`, `text-body-2-semibold`, `text-label` (sizes and weights from DESIGN.md "Tipografi").

- [ ] Load Bricolage Grotesque and Atkinson Hyperlegible Next with `next/font/google` (CSS variables `--font-heading`, `--font-body`). If Atkinson Hyperlegible Next is not in the `next/font/google` list of this Next version, use `next/font/local` with the files from Google Fonts. Set body font family.
- [ ] `npm i material-symbols`; import `material-symbols/rounded.css` once in `layout.tsx`.
- [ ] Implement `Icon` as `<span className="material-symbols-rounded" aria-hidden>{name}</span>`, 24px default.
- [ ] Define the typography utilities with `@utility` in `globals.css`.
- [ ] Verify: dev page using `<h1 className="text-h1">` shows Bricolage in computed `font-family`; `document.fonts.check('24px "Material Symbols Rounded"')` is true.
- [ ] Commit: `feat(ui): fonts, Material Symbols icon, type styles`

### T03: Vitest for lib helpers

**Labels:** frontend
**Depends on:** none
**Files:** Modify `frontend/package.json`, `.github/workflows/ci.yml`. Create `frontend/vitest.config.ts`, `frontend/lib/utils.test.ts`.

- [ ] Add devDependency `vitest`, script `"test": "vitest run"`, config with `environment: "node"` and alias `@` to the frontend root.
- [ ] Test `cn("a", false && "b", "c")` equals `"a c"` in `lib/utils.test.ts`.
- [ ] Add `npm test` after `npm run lint` in the frontend job of `ci.yml`.
- [ ] Verify: `npm test` shows 1 passed.
- [ ] Commit: `chore(frontend): add vitest`

### T04: Button restyle

**Labels:** frontend, design
**Depends on:** T01, T02
**Figma:** Components / Checklist, Button 126:6; Button Outline 210:49
**Files:** Modify `frontend/components/ui/button.tsx`

**Produces:** same API as today (`buttonVariants({ variant: "default" | "outline" | "link", size: "default" | "sm" | "lg" })`), new look.

- [ ] `default`: `bg-bg-inverse text-text-on-inverse`, `rounded-md`, Body/1 SemiBold. `outline`: transparent, `border-border-strong`, `text-text-brand`. Focus ring uses `border-accent` 2px.
- [ ] Sizes: default and lg are 48px high, sm is 44px. Full-width is the caller's choice. Disabled at 50% opacity.
- [ ] Verify: lint and build pass; render each variant and compare with the two Figma components.
- [ ] Commit: `feat(ui): restyle Button to design tokens`

### T05: Chip and Tab components

**Labels:** frontend, design
**Depends on:** T01, T02
**Figma:** Chip 126:3, Tab 126:9
**Files:** Create `frontend/components/ui/chip.tsx`, `frontend/components/ui/tab.tsx`

**Produces:**
- `Chip({ tone: "neutral" | "accent" | "brand" | "success" | "caution" | "danger"; icon?: string; children })`. `accent` is the Dasar hukum chip (gold fill, `text-on-accent`).
- `Tab({ selected: boolean; onClick: () => void; children })`, a `button` with `aria-pressed={selected}`, min height 44px.

- [ ] Implement both with token classes only. Status tones always include an icon or text (never color alone).
- [ ] Verify: lint and build; compare with Figma components.
- [ ] Commit: `feat(ui): Chip and Tab`

### T06: Field, Input, Textarea

**Labels:** frontend, design
**Depends on:** T01, T02
**Figma:** Input Field set 210:68 (Default 210:52, Error 210:60); Textarea 210:69
**Files:** Modify `frontend/components/ui/input.tsx`, `frontend/components/ui/label.tsx`. Create `frontend/components/ui/textarea.tsx`, `frontend/components/ui/field.tsx`.

**Produces:**
- `Field({ label: string; htmlFor: string; helper?: string; error?: string; children })` renders label, control slot, helper or error line (error uses danger text plus an icon, `role="alert"`).
- `Input` and `Textarea` take standard props; `aria-invalid` switches border to `border-danger`. Min height 48px. Textarea accepts `hint?: string` shown at bottom right (word counter).

- [ ] Implement. Right-icon (Figma prop "Ikon kanan") is an optional `trailing?: ReactNode` on `Input`.
- [ ] Verify: lint and build; compare Default and Error states with Figma.
- [ ] Commit: `feat(ui): Field, Input, Textarea`

### T07: TopBar and BottomNav

**Labels:** frontend, design
**Depends on:** T01, T02, T05
**Figma:** Top Bar set 210:83, Bottom Nav set 210:136, Nav Item 126:11
**Files:** Create `frontend/components/top-bar.tsx`. Modify `frontend/components/bottom-nav.tsx`.

**Produces:**
- `TopBar(props: { variant: "brand" } | { variant: "back"; title: string; onBack?: () => void })`. Back uses `router.back()` when `onBack` is missing.
- `BottomNav()` with four tabs: Beranda `/` (icon `home`), Checklist `/dashboard` (`checklist`), Dokumen `/documents` (`description`), Profil `/profil` (`person`). Active = `pathname === href`. No logout button here (moves to Profil, S11).

- [ ] Implement both; BottomNav is fixed bottom, pill style like Figma, safe-area padding.
- [ ] Verify: lint and build; tab highlight follows route.
- [ ] Commit: `feat(ui): TopBar and 4-tab BottomNav`

### T08: Sheet component

**Labels:** frontend, design
**Depends on:** T01, T02, T04
**Figma:** screen 10, sheet part of 216:310
**Files:** Create `frontend/components/ui/sheet.tsx`

**Produces:** `Sheet({ open: boolean; onClose: () => void; title: string; children })`. Use the native `<dialog>` with `showModal()` (no new dependency). Scrim `bg-bg-inverse-deep` at 60% layer opacity, panel `shadow-sheet`, `rounded-t-xl`, closes on Escape, scrim click and the "Tutup" button. Focus returns to the opener on close.

- [ ] Implement. Do not use paint opacity on token colors; set opacity on the scrim layer.
- [ ] Verify: manual test of Escape, scrim click, focus return; lint and build.
- [ ] Commit: `feat(ui): bottom Sheet`

### T09: Disclaimer note and legal chip

**Labels:** frontend, design
**Depends on:** T05
**Figma:** line "Informasi ini panduan umum, bukan nasihat hukum." at the bottom of every screen
**Files:** Modify `frontend/components/disclaimer-banner.tsx`, `frontend/components/citation-badge.tsx`

- [ ] `DisclaimerBanner`: one line of Body/2 secondary text with that exact copy, no box, no emoji. Keep the export name.
- [ ] `CitationBadge({ citation, onClick? })`: renders `Chip tone="accent"`; becomes a button (44px hit area) when `onClick` is given.
- [ ] Verify: lint and build.
- [ ] Commit: `feat(ui): disclaimer line and legal chip`

### T10: App shell

**Labels:** frontend, design
**Depends on:** T07
**Files:** Modify `frontend/app/(app)/layout.tsx`. Create `frontend/components/screen.tsx`.

**Produces:** `Screen({ children, bottomNav?: boolean })`, the 390 column with padding xl/lg/lg/lg and gap xl, `bg-bg-page`, centered `max-w-[430px]` on wide screens.

- [ ] Remove `<Nav />` from the layout; render `<BottomNav />` always. Keep `BusinessProfileProvider` and `RequireAuth`.
- [ ] Do not delete `nav.tsx` or `compliance-stepper.tsx` yet (X01 does).
- [ ] Verify: `/dashboard` and `/documents` render inside the new column with the 4-tab nav; lint and build.
- [ ] Commit: `feat(ui): mobile app shell`

### T11: Routes and auth redirects

**Labels:** frontend
**Depends on:** T10
**Files:** Modify `frontend/components/auth-guard.tsx`, `frontend/components/auth-form.tsx`. Create `frontend/app/(app)/profil/page.tsx` (heading only, S11 fills it).

- [ ] `RequireAuth`: remove `PUBLIC_APP_PATHS` so `/` is protected like the rest.
- [ ] `RedirectIfAuthed` and `AuthForm` success: go to `/` instead of `/onboarding` (S05 sends users without a profile on to `/onboarding`).
- [ ] Verify: logged out, `/` redirects to `/login`; logging in lands on `/`; lint and build.
- [ ] Commit: `feat(routes): protect / and add /profil`

### T12: Profile model and API hydration

**Labels:** frontend
**Depends on:** B01, T03
**Files:** Modify `frontend/components/business-profile-provider.tsx`, `frontend/lib/documents.ts` (`syncAndGenerateDocuments`), `frontend/lib/profiler.ts` (or new `frontend/lib/business-profile.ts`). Test: `frontend/lib/business-profile.test.ts`.

**Interfaces:**
- Produces: `BusinessProfile = { description: string; kbli: { code: string; title: string }; businessName?: string; location?: string; scale?: "mikro" | "kecil" }`
- Produces: `profileFromApi(r: BusinessProfileResponse): BusinessProfile` (maps `business_name`, `location` (null becomes undefined), `kbli_code`, `kbli_title`, `business_scale`)
- Produces: `profileToApiBody(p: BusinessProfile, isManualOverride?: boolean): { business_name?: string; location?: string; description: string; kbli_code: string; business_scale: "mikro" | "kecil"; is_manual_override: boolean }`. Single place that builds the upsert body.
- Produces: `fetchBusinessProfile(): Promise<BusinessProfile | null>` (`GET /api/v1/business-profile`, returns `null` on 404)

- [ ] Write failing tests: `profileFromApi` maps all fields and turns `location: null` into `undefined`; `profileToApiBody` omits `business_name` and `location` when absent; `fetchBusinessProfile` returns `null` on 404 (mock `apiFetch`).
- [ ] Implement. In the provider, when a token exists and `sessionStorage` has no profile, call `fetchBusinessProfile()` once after hydration and `setProfile` the result. In mock mode (no API base URL) skip the call.
- [ ] Make `syncAndGenerateDocuments` build its upsert body with `profileToApiBody`, so generating documents no longer resets the name to "Usaha UMKM Saya".
- [ ] Keep the `sessionStorage` key `legalyst_business_profile`; old stored shape (without `businessName` or `location`) must still load.
- [ ] Verify: `npm test` passes; manual: clear sessionStorage while logged in, reload `/dashboard`, profile returns with name and location.
- [ ] Commit: `feat(state): hydrate business profile from API`

### T13: Shared checklist hook and grouping

**Labels:** frontend
**Depends on:** T03
**Files:** Create `frontend/lib/use-checklist.ts`, `frontend/lib/checklist-groups.ts`. Test: `frontend/lib/checklist-groups.test.ts`.

**Interfaces:**
- Consumes: `fetchChecklist(kode, "mikro", description)` and `useChecklistProgress(kode)` (existing).
- Produces: `useChecklist(kode: string | undefined, description: string | undefined): { status: "loading" | "done" | "error"; obligations: Obligation[]; trackStatus: Partial<Record<ObligationTrack, TrackStatus>>; done: Set<string>; toggle(id: string): void; retry(): void }`
- Produces: `groupObligations(obligations: Obligation[], done: Set<string>, track?: ObligationTrack): { todo: Obligation[]; verify: Obligation[]; finished: Obligation[] }`. Done items go to `finished`; otherwise `needs_manual_verification` goes to `verify`; the rest to `todo`. `track` filters first.

- [ ] Write failing tests: done item lands in `finished` even if it needs verification; `track: "PIRT"` drops other tracks; empty input returns three empty arrays.
- [ ] Implement `groupObligations`, then `useChecklist` by moving the fetch effect out of `compliance-checklist.tsx` (do not edit that component here).
- [ ] Verify: `npm test` passes; lint and build.
- [ ] Commit: `feat(state): useChecklist and groupObligations`

### T14: Current user hook

**Labels:** frontend
**Depends on:** none
**Files:** Modify `frontend/lib/auth.ts`. Create `frontend/lib/use-current-user.ts`.

**Produces:** `fetchMe(): Promise<{ email: string }>` (`GET /auth/me`) and `useCurrentUser(): { email: string | null; status: "loading" | "done" | "error" }`. In mock mode return `{ email: null, status: "done" }`.

- [ ] Implement both; no caching beyond the hook's own state.
- [ ] Verify: lint and build; with API configured, `email` is filled after login.
- [ ] Commit: `feat(auth): useCurrentUser`

### S01: Login and register screens

**Labels:** frontend, design
**Depends on:** T04, T06, T07, T09
**Figma:** 01 Masuk 214:131, 02 Masuk error 214:166, 03 Daftar 214:200
**Files:** Modify `frontend/components/auth-form.tsx`, `frontend/app/(auth)/layout.tsx`

- [ ] Login: `TopBar brand`, tagline "Urus izin usaha, tanpa pusing.", subtitle, two `Field`s, `Button` "Masuk", switch link to `/register`.
- [ ] Register: `TopBar back` titled "Daftar", helper "Gunakan huruf dan angka agar lebih aman." under password, third field "Ulangi kata sandi", disclaimer line.
- [ ] Error state: field errors use Field `error`; server error ("Email atau kata sandi belum cocok. Coba lagi.") shows above the form as a danger note with icon. Keep validation rules and `authErrorMessage` mapping in `lib/auth.ts` unchanged except the login 401 copy.
- [ ] Keep the "Sesi Anda telah berakhir" notice, restyled.
- [ ] Verify: screenshots of all three Figma states at 390px; lint and build.
- [ ] Commit: `feat(auth): Figma login and register`

### S02: Onboarding steps, describe and searching

**Labels:** frontend, design
**Depends on:** T04, T05, T06, T07, T09, T12
**Figma:** 04 Ceritakan usaha 215:150 (includes Nama usaha and Lokasi usaha), 05 Mencari jenis usaha 215:186; Loading Step set 211:89
**Files:** Modify `frontend/components/business-profiler.tsx`, `frontend/app/(app)/onboarding/page.tsx`. Create `frontend/components/loading-steps.tsx`.

**Interfaces:**
- Produces: `type OnboardingStep = "describe" | "searching" | "pick" | "manual"` held in `BusinessProfiler`; S03 and S04 render the last two.
- Produces: `LoadingSteps({ steps: string[]; active: number })` with Selesai, Berjalan, Menunggu rows. Reuse it in S06 (checklist loading).

- [ ] Turn the single-form component into a step machine; `searching` is entered on submit and replaces the form with the 05 screen ("Kami sedang mencari", echo of the story labelled "Cerita Anda", three loading steps advancing every 600ms, "Ubah cerita" returns to `describe`). Keep the existing `matchKbli` call and error handling; on error go back to `describe` with the message.
- [ ] `describe` has three fields in this order: Input "Nama usaha" (placeholder "Contoh: Dapur Sambal Mak Nyuss", helper "Nama yang tertulis di dokumen Anda."), Input "Lokasi usaha" (placeholder "Contoh: Sleman, DI Yogyakarta", helper "Kota atau kabupaten tempat usaha berjalan."), then the Textarea with hint "N dari minimal 10 kata". Examples are `Tab` chips (Keripik rumahan, Kedai kopi, Katering, Toko kelontong) and fill only the description. Button "Cari jenis usaha". Keep `MIN_WORDS = 10` and the example texts.
- [ ] Validation on submit: name and location are required ("Nama usaha wajib diisi.", "Lokasi usaha wajib diisi."), trimmed, max 255 characters. Name and location are held in `BusinessProfiler` state and survive the steps `searching`, `pick` and `manual`.
- [ ] If a profile already exists (user came from "Ubah profil usaha" on Profil), prefill all three fields from it.
- [ ] `handleUseKbli` saves `businessName` and `location` in the profile and sends them through `profileToApiBody` (T12).
- [ ] Remove `ComplianceStepper` from the onboarding page; show the small label "LANGKAH 1 DARI 2" and a back `TopBar` titled "Profil usaha".
- [ ] Verify: both screens match Figma; submitting fewer than 10 words shows the field error; lint and build.
- [ ] Commit: `feat(onboarding): describe and searching steps`

### S03: KBLI candidate list

**Labels:** frontend, design
**Depends on:** S02
**Figma:** 06 Pilih jenis usaha 215:215; KBLI Candidate set 211:112 (Default 211:90, Dipilih 211:101)
**Files:** Modify `frontend/components/business-profiler.tsx`. Create `frontend/components/kbli-candidate.tsx`.

**Interfaces:**
- Produces: `KbliCandidateRow({ candidate: KbliCandidate; selected: boolean; onSelect: () => void })`. Shows "KBLI {code}", title, "Kecocokan tinggi | sedang | rendah" (from `confidence`: 0.75 or more high, 0.5 to below 0.75 medium, below 0.5 low), "Risiko {RISK_LABEL} · Skala mikro", and a "Dipilih" Chip or a "Pilih usaha ini" outline button.

- [ ] Render step `pick`: heading "Pilih jenis usaha Anda", intro sentence, three candidate rows, `Button` "Lanjut ke checklist" (existing `handleUseKbli` logic, then `router.push("/dashboard")`), outline "Pilih sendiri" that sets step `manual`.
- [ ] Keep radio semantics (`role="radiogroup"`) for accessibility.
- [ ] Verify: matches Figma; selecting a row moves the Dipilih chip; lint and build.
- [ ] Commit: `feat(onboarding): KBLI candidate step`

### S04: Pilih sendiri (manual KBLI)

**Labels:** frontend, design
**Depends on:** S03, T06
**Figma:** 07 Pilih sendiri 215:268
**Files:** Modify `frontend/components/kbli-manual-search.tsx`, `frontend/components/business-profiler.tsx`

- [ ] Render step `manual` as a full step: chip "KECOCOKAN RENDAH", heading "Kami kurang yakin", explanation, outline "Ubah cerita" (back to `describe`), Input "Cari jenis usaha", result count line, then result rows (code, title, risk). Keep the 250ms debounce and `searchKbli`.
- [ ] Choosing a result sets `manual`, then goes to the existing confirm path (`is_manual_override: true`). Auto-enter this step when the top candidate confidence is below 0.5 (proposal; confirm with design owner).
- [ ] Verify: matches Figma; search "kopi" returns rows; lint and build.
- [ ] Commit: `feat(onboarding): manual KBLI step`

### S05: Beranda

**Labels:** frontend, design
**Depends on:** T11, T12, T13, T04, T07, T09
**Figma:** 08 Beranda 216:222
**Files:** Modify `frontend/app/(app)/page.tsx`

- [ ] Replace the marketing page. After profile hydration, no profile means `router.replace("/onboarding")`.
- [ ] Sections: label with the business name (prefixed "CONTOH · " only in mock mode; "Usaha Anda" if the name is missing); heading "Yang perlu Anda urus"; line "Kode jenis usaha (KBLI): {code} · Skala mikro · {location}" (drop the last part if location is missing); progress block "KEMAJUAN {done} dari {total} kewajiban selesai" with "Lihat checklist" button to `/dashboard`; "Berikutnya" list with the first three `todo` rows from `groupObligations` (track chip, title, Dasar hukum line); "Dokumen siap dibuat" row linking to `/documents`.
- [ ] Loading and error states reuse `LoadingSteps` (S02) and a retry button.
- [ ] Verify: matches Figma; logged in with no profile redirects; long business name truncates at 390px; lint and build.
- [ ] Commit: `feat(home): personal Beranda`

### S06: Checklist header, tabs and empty state

**Labels:** frontend, design
**Depends on:** T13, T05, T07, T10, S02
**Figma:** Checklist 127:6 (top part), 09 Checklist kosong 216:281
**Files:** Modify `frontend/app/(app)/dashboard/page.tsx`, `frontend/app/(app)/dashboard/compliance-checklist.tsx`

- [ ] Use `useChecklist`; drop the local fetch effect.
- [ ] Render: `TopBar brand`, heading "Checklist kewajiban usaha", KBLI line "Kode jenis usaha (KBLI): {code} · Skala mikro · {location}" (drop the last part if missing), "N dari M kewajiban selesai", track `Tab`s (Semua, OSS-RBA, PIRT, Halal, SPT). Selected tab is passed to `groupObligations` as `track`.
- [ ] Empty (no profile): screen 09 copy and "Cari jenis usaha" button to `/onboarding`.
- [ ] Loading uses `LoadingSteps`; error keeps "Coba lagi".
- [ ] Remove `ComplianceStepper` from this page. List rows are S07.
- [ ] Verify: matches Figma 127:6 header and 09; switching tabs filters; lint and build.
- [ ] Commit: `feat(checklist): header, track tabs, empty state`

### S07: Checklist rows and groups

**Labels:** frontend, design
**Depends on:** S06, T09
**Figma:** Checklist Item 126:14; list part of 127:6
**Files:** Modify `frontend/app/(app)/dashboard/compliance-checklist.tsx`. Create `frontend/components/checklist-item.tsx`.

**Interfaces:**
- Produces: `ChecklistItem({ obligation: Obligation; done: boolean; onToggle: () => void; onOpenLegal: (o: Obligation) => void })`.

- [ ] Render three divider-row groups with counts: "Perlu dikerjakan", "Perlu dicek sendiri", "Selesai". Row: track tag, title, description (`requirement_text`), legal Chip (calls `onOpenLegal`), outline "Tandai selesai" (see Data gaps), and "Buat dokumen" link to `/documents` for rows that have a document. `verify` rows show the note and a "Cara mengeceknya" link to `source_url`. `Selesai` rows are compact with a success check.
- [ ] Remove the old `ObligationCard`, amber and emerald classes.
- [ ] Verify: matches Figma 127:6; toggling moves a row between groups and persists after reload; lint and build.
- [ ] Commit: `feat(checklist): grouped item rows`

### S08: Dasar hukum sheet

**Labels:** frontend, design
**Depends on:** T08, S07
**Figma:** 10 Dasar hukum 216:310
**Files:** Modify `frontend/app/(app)/dashboard/compliance-checklist.tsx`. Create `frontend/components/legal-sheet.tsx`.

**Interfaces:**
- Produces: `LegalSheet({ obligation: Obligation | null; onClose: () => void })`, built on `Sheet`.

- [ ] Content: label "DASAR HUKUM", obligation title, "KUTIPAN · CONTOH" with the quote text, citation chip, outline "Buka sumber resmi" (`source_url`, new tab, hidden if empty), "Tutup".
- [ ] Wire `onOpenLegal` from S07 to hold the selected obligation in state.
- [ ] Verify: opens from any legal chip; Escape closes; focus returns; lint and build.
- [ ] Commit: `feat(checklist): Dasar hukum sheet`

### S09: Documents, ready state

**Labels:** frontend, design
**Depends on:** T04, T05, T07, T09, T10
**Figma:** 11 Buat dokumen 218:329; Document Row set 211:144 (Siap 211:113)
**Files:** Modify `frontend/components/documents-view.tsx`, `frontend/app/(app)/documents/page.tsx`. Create `frontend/components/document-row.tsx`.

**Interfaces:**
- Produces: `DocumentRow({ title: string; meta: string; state: "siap" | "dibuat" | "gagal"; downloadState: "idle" | "loading" | "done" | "error"; onDownload: () => void; onRetry: () => void })`. S10 uses the other two states.

- [ ] Render: `TopBar brand`, heading "Buat dokumen", intro, success chip "3 dokumen siap diunduh", `DocumentRow` list (title, "{issuer} · PDF · Contoh" in mock mode, button "Unduh PDF"), outline "Unduh semua (.ZIP)", "Langkah berikutnya" three lines with `oss.go.id` and `ptsp.halal.go.id` links.
- [ ] Keep existing download, ZIP and 401 handling (`ApiError` 401 redirects through the guard instead of the inline "Masuk" card; remove that card). No profile: same empty state as Checklist (S06 copy).
- [ ] Remove `ComplianceStepper` here.
- [ ] Verify: matches Figma 11; download works in mock mode; lint and build.
- [ ] Commit: `feat(documents): Figma ready state`

### S10: Documents, generating and failed states

**Labels:** frontend, design
**Depends on:** S09
**Figma:** 12 Dokumen sedang dibuat 218:396, 13 Dokumen gagal dibuat 218:450
**Files:** Modify `frontend/components/documents-view.tsx`, `frontend/lib/documents.ts`. Test: `frontend/lib/documents.test.ts`.

**Interfaces:**
- Produces: `listDocuments(): Promise<Pick<GeneratedDocument, "id" | "status">[]>` (`GET /api/v1/documents`).
- Produces: `retryDocument(id: DocumentType, kbliCode: string): Promise<void>` (calls `POST /api/v1/documents/generate` with that single document type; check `DocumentGenerateRequest` in `backend/app/schemas.py` for the field name).
- Produces: `mergeStatuses(docs: GeneratedDocument[], list: { id: DocumentType; status: DocumentGenStatus }[]): GeneratedDocument[]`.

- [ ] Write failing test: `mergeStatuses` keeps order and overwrites `status` by id; unknown ids are ignored.
- [ ] Map `status` to row state: `pending` to "Sedang dibuat", `failed` to "Gagal dibuat" with "Coba lagi", `ready` to "Siap".
- [ ] After generate, if any row is `pending`, poll `listDocuments` every 2s, at most 15 times, then mark leftovers `failed`. Stop polling on unmount.
- [ ] Failed banner: "Satu dokumen gagal dibuat" with the Figma explanation; other rows stay downloadable. Retry affects only that row.
- [ ] Verify: matches Figma 12 and 13 using a stubbed response; `npm test` passes; lint and build.
- [ ] Commit: `feat(documents): per-row generating and failed states`

### S11: Profil screen

**Labels:** frontend, design
**Depends on:** T11, T12, T14, T04, T07, T09
**Figma:** 14 Profil 218:513
**Files:** Modify `frontend/app/(app)/profil/page.tsx`

- [ ] Sections: heading "Profil" and intro; "Usaha Anda" rows (NAMA USAHA, KODE JENIS USAHA (KBLI) as "{code} · {title}", SKALA DAN LOKASI as "Mikro · {location}"); outline "Ubah profil usaha" to `/onboarding`; "Akun" with EMAIL from `useCurrentUser`; outline "Keluar" running the existing logout (`clearToken`, `setProfile(null)`, `router.push("/login")`).
- [ ] Show "-" for any missing value (older profiles have no location).
- [ ] Verify: matches Figma 14; Keluar returns to `/login` and `/` is protected again; lint and build.
- [ ] Commit: `feat(profile): Profil screen`

### X01: Remove legacy UI

**Labels:** frontend
**Depends on:** S01, S02, S03, S04, S05, S06, S07, S08, S09, S10, S11
**Files:** Delete `frontend/components/nav.tsx`, `frontend/components/compliance-stepper.tsx`. Modify `frontend/package.json`, `frontend/app/globals.css`.

- [ ] Confirm no imports remain: `grep -rn "nav\"\|compliance-stepper\|lucide-react\|slate-\|emerald-\|amber-" frontend/app frontend/components` returns nothing (ignore `app/wireframe`).
- [ ] Delete the two files, `npm uninstall lucide-react`, remove the legacy shadcn aliases from `globals.css` (T01).
- [ ] Verify: lint and build pass; walk the whole flow once.
- [ ] Commit: `chore(ui): remove legacy nav, stepper, lucide`

### X02: Visual and accessibility QA

**Labels:** frontend, design, accessibility
**Depends on:** X01
**Files:** Modify `docs/design/DESIGN.md` (status section only)

- [ ] Walk all 14 screens at 390px against Figma; list any mismatch as a comment, fix small ones in this PR.
- [ ] Check: all touch targets at least 44px, text at least 12px, visible focus on every control, status never color-only, tab order matches visual order, no horizontal scroll.
- [ ] Run once with `NEXT_PUBLIC_API_BASE_URL` unset (mock) and once against the staging API.
- [ ] Update the "Status pembangunan" section of `DESIGN.md` to say the frontend adopts the Figma design.
- [ ] Commit: `docs(design): record frontend adoption`

---

## Dependency Order

```
T01 -> T02 -> T04, T05, T06 -> T07 -> T10 -> T11
T05 -> T09          T04 + T02 -> T08         T03 -> T13
B01 -> B02          B01 + T03 -> T12          T14 (independent)
S01 (T04,T06,T07,T09)   S02 (+T12) -> S03 -> S04   S05 (T11,T12,T13)
S06 -> S07 -> S08       S09 -> S10          S11 (T11,T12,T14)
all S -> X01 -> X02
```

Parallel waves: (1) B01, T01, T03, T14. (2) B02, T02, T12, T13. (3) T04, T05, T06. (4) T07, T08, T09. (5) T10, S01, S02. (6) T11, S03, S06, S09. (7) S04, S05, S07, S10, S11. (8) S08. (9) X01. (10) X02.
