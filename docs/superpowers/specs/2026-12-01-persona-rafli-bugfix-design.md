# Persona Uda Rafli bug fixes: design

Date: 2026-12-01. Branch base: `dev`. Source: local testing with persona Uda Rafli (rumah makan Padang, KBLI 56101).

## Intent and why

Uda Rafli's run showed six groups of problems that make the app look unfinished and, in two cases, give wrong
legal guidance (wrong KBLI, expired regulation). Goal: a F&B owner gets the right KBLI, a readable checklist,
a working documents screen and an answer from "Tanya aturan" that covers NIB, SLHS and Halal, not just one.

## Goals / non-goals / anti-goals

- Goals: fix all six reported groups, in 3 batches, each its own PR, each verified locally before the next.
- Non-goals: new features, redesign of the whole visual system, new infra, training or fine-tuning models.
- Anti-goals: a fix that hides a symptom (e.g. widening padding while the floating nav stays); wrong article
  numbers in the corpus; the chat showing raw corpus text or internal IDs (`HALAL-001`) to users.

## Constraints

- AGENTS.md: no Azure, RAG only, KBLI 2025 5-digit, every obligation row needs `source_url` + `source_article`.
- `data/kbli_2025.csv` is BPS-sourced; do not edit it to add aliases.
- Gemini is already the first LLM in `_generate_grounded_json` (`gemini-3.5-flash-lite`, then `gemini-3.8-flash`,
  then OpenRouter). Raw-ID titles and the raw "dump" chat answer only appear when every LLM attempt fails
  (timeout, 503, quota). Fixes must not depend on the LLM being up.
- Legal wording changes (PP 28/2025) need the user's review before merge.

## Approaches considered

- KBLI search: (a) Postgres FTS `ts_rank`; (b) in-memory scoring over the 313-row catalog plus an alias file;
  (c) re-embed with aliases. **Pick (b)**: the catalog is CSV-loaded, not in Postgres, so FTS adds a dependency for
  313 rows. For the semantic `match_kbli` path, blend an alias exact-match boost onto cosine instead of
  re-embedding (needs the Gemini key and regenerating `kbli_vectors.npy`).
- RAG diversity: (a) raise `k` only; (b) MMR; (c) guaranteed slots per track. **Pick (c) + k=10**: the corpus has 4
  tracks, so per-track slots guarantee OSS/PIRT/Halal/SPT coverage, which MMR does not.
- Titles: (a) LLM-generated; (b) hand-written `title` column in the CSVs. **Pick (b)**: works with the LLM down.
- Bottom nav: docked, not floating (user-proposed, matches the screenshots' leak under the nav).

## Batch 1: backend and data (PR 1)

1. KBLI search (`backend/app/services/profiler.py`): new `data/kbli_aliases.csv` (`kode,alias`; e.g. 56101 ->
   rumah makan, warteg, restoran, padang, warung makan). Score = exact phrase in alias/title > all tokens in
   alias/title > all tokens in description > partial; `kode` only breaks ties. Digit queries keep prefix match.
   Remove `rumah` from the stopwords (keep `rumahan`). Semantic path: add alias-hit boost. Add "rumah makan
   padang" cases to `data/kbli_eval.csv`.
2. Chat/RAG (`backend/app/services/compliance.py`): retrieve k=10, guarantee up to 2 chunks per track present in
   the checklist, send up to 8 to the LLM. System prompt: synthesize a structured answer, never print
   obligation IDs, cite by article name. Dedupe citations by `(source_article, source_url)`. Fallback when the
   LLM is down: short template grouped by track, no IDs, deduped sources (my call; user was shown the
   choice and asked why Gemini is not used, answer above).
3. Disclaimer: one source of truth. Backend keeps `disclaimer`; frontend shows it once.
4. Titles: add `title` column (plain Indonesian, <= 60 chars) to `data/TEMPLATE_obligations.csv`,
   `obligations_oss/pirt/halal_spt.csv`, update `data/README.md`, loader, and
   `frontend/lib/data/obligations-oss.json` mock. `_derive_title` stays only as last-resort fallback.
5. Legal basis: re-check all 18 rows citing PP 5/2021 against PP 28/2025 on peraturan.bpk.go.id. Draft the
   corrected `source_article`/`source_url` per row in a review table; the user approves wording before merge.
   Update schema examples and `documents.py:40` text. Note PP 5/2021 as revoked where still referenced.

## Batch 2: app shell and checklist layout (PR 2)

1. `bottom-nav.tsx`: docked `fixed inset-x-0 bottom-0`, solid bg, `border-t`, `h-16`, `pb-[env(safe-area-inset-bottom)]`,
   no pill; active = navy/amber icon+label. `Screen`/layout bottom padding `pb-24`.
2. Next.js dev badge: set `devIndicators` in `next.config.ts` so it no longer overlaps Beranda.
3. Checklist (`checklist-item.tsx`, dashboard page): filter chips scroll with a right fade edge; each item is a
   bordered card; title no longer repeats the track or shows IDs; button spacing clear of the nav.
4. Home (`app/(app)/page.tsx`): quick actions (Tanya aturan, Dokumen) directly under Kemajuan, `grid-cols-2`;
   progress bar in the Kemajuan card; "Berikutnya" items in bordered cards, title + `line-clamp-1` summary
   instead of the full legal basis.

## Batch 3: components and copy (PR 3)

1. Reproduce the documents failure first (backend + frontend locally, Playwright, Network tab, API logs). Record
   the cause in `docs/testing/bug-log.md`, then fix it.
2. `documents-view.tsx`, `lib/api.ts`: distinguish network failure, timeout, 4xx and 5xx; "Gagal memuat daftar
   dokumen" for list failures, "Dokumen gagal dibuat" only after a generate attempt; error card soft tint
   (`bg-red-50 border-red-200 text-red-900`) with a high-contrast "Coba lagi".
3. `legal-sheet.tsx`: label "Ringkasan kewajiban"; heading from the new `title`; citation badge `rounded-xl`,
   `items-start`; "Buka sumber resmi" primary with external-link icon, "Tutup" ghost; drag handle and X.
4. `chat-ask.tsx`: render the answer as clean text (markdown or paragraphs), one disclaimer, citations list
   deduped, `pb` clear of the nav.

## Verification

Backend: pytest for search ranking (eval cases), chat retrieval diversity, dedupe, fallback without IDs.
Frontend: vitest for error classification and grouping; Playwright run of the Uda Rafli persona at 390px.
Each batch: manual check on `next dev` and the local API before the next batch starts.

## Left to the builder

Alias list for other F&B/retail KBLIs beyond 56101, exact copy of titles, icon choices, number of chunks per
track within the limits above.
