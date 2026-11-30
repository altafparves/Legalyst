# Persona Rafli Fixes, Batch 3 (Components and Copy) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (user chose inline/native). Checkbox steps.

**Goal:** Honest, differentiated API error messages; a documents screen whose error copy and styling match what happened; a legal sheet that reads as a real legal summary with a clear primary action and easy close; chat answers rendered as clean structured text with grouped sources.

**Architecture:** Frontend only. Error classification lives in `frontend/lib/api.ts` (pure, vitest). Chat formatting is a pure helper `frontend/lib/chat-format.ts` (vitest). Layout/copy behaviour is asserted with Playwright in `frontend/e2e/batch3.spec.ts` (mocked API).

**Spec:** `docs/superpowers/specs/2026-12-01-persona-rafli-bugfix-design.md` (Batch 3).

## Reproduction result (spec step "reproduce first")

Ran API (SQLite, `backend/scripts/run_local_sqlite.py`, port 8010) and the frontend (port 3010, worktree) and opened `/documents` as a fresh user: `POST /business-profile` 200, `POST /documents/generate` 200, three documents "Selesai". **The failure did not reproduce on a healthy stack**, so the reported failure comes from the tester's running backend or database (or CORS/session), not from the screen logic. What the screen did wrong: it showed "Dokumen gagal dibuat" plus "Periksa koneksi internet" for every kind of failure, and never showed the real status or detail. This batch makes the screen say what happened and expose the HTTP status/detail so the real cause is visible next time. The tester should check the uvicorn terminal and the Network tab for `/api/v1/documents/generate`.

## Global Constraints

- Copy in Bahasa Indonesia, plain words; no internal IDs shown to users.
- Reuse existing tokens/components (`Button`, `Chip`, `Icon`, `Sheet`); soft error tint uses `bg-red-50 border-red-200 text-red-900` (checked at runtime).
- Do not change backend. Do not change `Screen`/`BottomNav` (Batch 2).

## Review Focus

- Backend down (fetch `TypeError`) vs 5xx vs timeout vs 401 vs 404 each yield a different message; none says "Periksa koneksi internet" for a server-side status.
- `Sheet` closes by X, backdrop, Escape and "Tutup"; focus returns to the opener; X has an accessible name.
- Chat answer containing `**bold**`, `* item`, `- item`, numbered lists and blank lines renders without raw markdown symbols.
- Citations with the same URL are shown as one link with all article names, none dropped.
- Very long answer and long citation text stay inside the column, last text clears the nav.

---

### Task 1: API error classification

**Files:** Modify `frontend/lib/api.ts`; Test `frontend/lib/api.test.ts` (new).

**Interfaces:** Produces `type ApiErrorKind = "network" | "timeout" | "session" | "rate" | "unavailable" | "server" | "client"`, `classifyApiError(error: unknown): ApiErrorKind`, `apiErrorDetail(error: unknown): string` (e.g. `"HTTP 500: detail"`, `"Jaringan: Failed to fetch"`), and `apiErrorMessage(error, action)` using them. `authFetch` aborts after 60 s (`AbortSignal.timeout`, combined with a caller signal if present) so a hung request yields kind `timeout`.

- [ ] **Step 1: Failing vitest** `api.test.ts`: `classifyApiError(new TypeError("Failed to fetch")) === "network"`; `new DOMException("x","TimeoutError")` → `"timeout"`; `new ApiError(401,"")` → `"session"`; 429 → `"rate"`; 502/503/504 → `"unavailable"`; 500 → `"server"`; 404 and 422 → `"client"`. `apiErrorMessage` for network contains "menghubungi server" and not "Periksa koneksi internet" for 500; for 404 contains "404". `apiErrorDetail(new ApiError(500,"API request failed with status 500: boom"))` contains "500" and "boom".
- [ ] **Step 2: Run** `npx vitest run lib/api.test.ts` Expected: FAIL.
- [ ] **Step 3: Implement** in `lib/api.ts`; keep existing 429/502-504/5xx texts, change network to "Tidak dapat menghubungi server. Periksa koneksi internet Anda atau coba lagi sebentar lagi.", timeout to "Server terlalu lama merespons. Coba {action} lagi sebentar lagi.", session to "Sesi Anda berakhir. Masuk kembali lalu coba lagi.", client to "Permintaan tidak bisa diproses (kode {status}). Coba {action} lagi atau hubungi kami jika terus terjadi.".
- [ ] **Step 4: Run** vitest. Expected: PASS. **Step 5: Commit** `feat(ui): classify API errors (network, timeout, session, 4xx, 5xx)`.

### Task 2: Documents screen error copy and styling

**Files:** Modify `frontend/components/documents-view.tsx`; Test `frontend/e2e/batch3.spec.ts` (new).

- [ ] **Step 1: Failing e2e** (mock API): (a) `POST /business-profile` returns 500 → page shows heading "Gagal memuat dokumen" (not "Dokumen gagal dibuat"), the message differs from the network case, a "Detail teknis" line contains "500", the card has computed `background-color` of red-50 (not solid red-600) and the "Coba lagi" button is visible and enabled; (b) request aborted (`route.abort()`) → message contains "menghubungi server"; (c) generate succeeds but one document has `status: "failed"` → card title "Satu dokumen gagal dibuat" and body does NOT contain "koneksi internet".
- [ ] **Step 2: Run** `npx playwright test e2e/batch3.spec.ts -g documents` Expected: FAIL.
- [ ] **Step 3: Implement.** Store the raw error (`genErrorDetail = apiErrorDetail(error)`); page-level error title "Gagal memuat dokumen"; both alert cards use `rounded-lg border border-red-200 bg-red-50 p-lg text-red-900`; "Coba lagi" becomes a solid `Button` (default variant, navy) ; failed-row card body: "Pembuatan dokumen ini tidak berhasil. Tekan Coba lagi di barisnya. Dokumen lain tetap bisa diunduh."; add `<details>` "Detail teknis" showing the detail string.
- [ ] **Step 4: Run** e2e. Expected: PASS. **Step 5: Commit** `fix(ui): documents error copy, soft tint and technical detail`.

### Task 3: Legal sheet and Sheet affordances

**Files:** Modify `frontend/components/legal-sheet.tsx`, `frontend/components/ui/sheet.tsx`, `frontend/components/citation-badge.tsx`; Test `frontend/e2e/batch3.spec.ts`.

- [ ] **Step 1: Failing e2e** (dashboard, open a citation badge): the sheet shows the label "Ringkasan kewajiban" and not "Kutipan" or "Contoh"; no text matching `/\b(OSS|PIRT|HALAL|SPT)-\d{3}\b/`; the badge has computed `border-radius` below 999px (not a pill) and its icon aligns to the top (`align-items: flex-start`); "Buka sumber resmi" has a solid (non-transparent) background and "Tutup" a transparent one; a drag handle (`[data-slot="sheet-handle"]`) and a button named "Tutup" with an X icon at the top right exist; Escape closes the sheet.
- [ ] **Step 2: Run** `-g "legal sheet"` Expected: FAIL.
- [ ] **Step 3: Implement.** `Sheet`: add handle bar (`data-slot="sheet-handle"`) and a top-right icon button `aria-label="Tutup"` (X); bottom "Tutup" becomes `variant="link"` ghost. `LegalSheet`: label "Ringkasan kewajiban", primary full-width `buttonVariants()` link "Buka sumber resmi" with `open_in_new` icon (keep sr-only "(tab baru)"). `CitationBadge`: multi-line safe (`rounded-xl`, `items-start`, icon `mt-xs`, text wraps) via a `shape` handled in `Chip` className only for this component. Title uses `obligation.title` (already corpus title).
- [ ] **Step 4: Run** e2e. Expected: PASS. **Step 5: Commit** `fix(ui): legal sheet labels, hierarchy and close affordances`.

### Task 4: Chat answer rendering and grouped sources

**Files:** Create `frontend/lib/chat-format.ts`, `frontend/lib/chat-format.test.ts`; Modify `frontend/components/chat-ask.tsx`; Test `frontend/e2e/batch3.spec.ts`.

**Interfaces:** `type AnswerBlock = { type: "p"; text: string } | { type: "ul"; items: string[] }`; `formatAnswer(raw: string): AnswerBlock[]` (strips `**`/`__`/backticks and leading `#`; lines starting `- `, `* `, `• ` or `1. ` become list items; blank lines split paragraphs); `groupCitations(c: ChatCitation[]): { url: string; articles: string[] }[]` (by `source_url`, order kept, articles deduped).

- [ ] **Step 1: Failing vitest**: `formatAnswer("Izin:\n- **NIB** dulu\n- Halal\n\nCatatan")` → `[p "Izin:", ul ["NIB dulu","Halal"], p "Catatan"]`; `formatAnswer("1. A\n2. B")` → one `ul` with two items; `formatAnswer("")` → `[]`; `groupCitations` merges two citations with the same URL into one entry with two articles and keeps a third separate. e2e: mocked `/chat/ask` returns markdown-ish text and three citations (two share a URL) → no `**` visible, list items rendered as `li`, two "Buka sumber resmi" links (not three), single disclaimer text, last element above the nav.
- [ ] **Step 2: Run** vitest + `-g chat` Expected: FAIL.
- [ ] **Step 3: Implement** helpers and render blocks (`<p>`/`<ul class="list-disc pl-xl">`) and grouped sources (article names listed, one link per URL) in `chat-ask.tsx`.
- [ ] **Step 4: Run** vitest, e2e. Expected: PASS. **Step 5: Commit** `fix(ui): clean chat answer rendering and grouped sources`.

---

## Batch gate

- [ ] `npx vitest run`, `npx playwright test`, `npx eslint app components lib e2e`, `npx tsc --noEmit` (ignore stale `.next` wireframe types).
- [ ] Screenshots at 390x844: documents error state, legal sheet, chat answer.
- [ ] Final whole-branch review (most capable model), one fix pass, then PRs.
