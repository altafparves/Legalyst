# Batch 4: Auth and onboarding screens, document location

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Land #114 S01, #115 S02, #116 S03, #117 S04, #129 B02.
**Spec:** `docs/superpowers/plans/2026-11-30-figma-ui-adoption.md` sections S01-S04, B02. Staging: feat -> dev -> main. Stacked on batch 3 (#136).

## Decisions beyond the spec text
- Picking a result in the manual step finishes onboarding directly (`finish(candidate, true)` sends `is_manual_override: true`), instead of returning to the candidate list.
- Top confidence below 0.5 goes straight to the manual step with the "Kecocokan rendah" chip (issue decision 4); "Pilih sendiri" from the list shows the manual step without it.

## Review Focus
- Name or location empty, or over 255 characters: field error, no request (Field `role="alert"`).
- Fewer than 10 words: field error.
- `matchKbli` fails: back to `describe` with the error message and the typed values kept.
- Existing profile (opened from Profil): all three fields prefilled once, not overwritten while typing.
- "Ubah cerita" from searching or manual keeps name, location and story.
- Older profile with no location: location field starts empty and is required.

### Tasks (gate: lint, vitest, build, playwright; smoke test now fills name and location)
- [x] S01 auth form and layout
- [x] S02 describe + searching steps, `LoadingSteps`, step machine in `BusinessProfiler`
- [x] S03 `KbliCandidateRow`, pick step
- [x] S04 `KbliManualSearch` as a full step
- [x] B02 "Lokasi Usaha" row in generated documents (backend)
