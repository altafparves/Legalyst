# Release and submission checklist (Week 3)

Tracks issue #81. Tick an item only when someone has actually done it.

## Code and deploy
- [x] Figma redesign adopted on every P0 screen (#114 to #127), legacy UI removed (#125).
- [x] Visual and accessibility QA at 390 px: axe-core 0 violations, no horizontal scroll, tap targets at least 44 px, keyboard focus rings (#126, see `docs/design/DESIGN.md`).
- [x] CI green on `dev`: backend ruff and pytest, frontend lint, vitest, build, Playwright.
- [ ] `dev` merged into `main`; `main` deploys cleanly to Vercel (frontend) and the backend host.
- [ ] Feature freeze announced: after this, only bug fixes are merged.

## Security
- [x] Current tree scanned for API keys and tokens (Meta, Google, JWT patterns): none found.
- [ ] Meta API key leaked in commit 8344fb7 rotated in the Meta developer console, and the new key set only in Vercel/Render env vars. See `docs/incident-meta-api-key-leak.md`.

## Demo
- [x] 5-minute demo script with 3 personas: `docs/demo-script.md`.
- [ ] Rehearsal on the production URLs, at least twice, all scenarios.
- [ ] Backup screen recording of one full run saved with the slides.

## Research
- [ ] Usability testing with at least 3 real MSME owners (#72). Template: `docs/usability-testing.md`. Results must come from real sessions.
- [ ] Findings applied in the frontend (#80).

## Docs
- [x] README: overview, team, architecture, live URLs, local setup.
- [x] GitHub Pages screenshots refreshed with the new UI (`docs/assets/screens/`).
- [ ] Usability findings summary added to `docs/index.md` (after #72).

## Submission
- [ ] Final report
- [ ] Slides
- [ ] Repository link
- [ ] Live URLs checked on submission day: frontend, API `/health`, `/health/db`
