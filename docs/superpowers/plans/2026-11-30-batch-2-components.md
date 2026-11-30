# Batch 2: Shared components

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Land #103 Button, #104 Chip and Tab, #105 Field/Input/Textarea, #106 TopBar and BottomNav, #107 Sheet.
**Spec:** `docs/superpowers/plans/2026-11-30-figma-ui-adoption.md` sections T04-T08. Interfaces are exactly as written there.
**Staging:** feat -> dev -> main.

## Review Focus
- Restyled Button/Input/Label still work on unmigrated screens (login, onboarding, dashboard, documents); the e2e smoke test covers this.
- BottomNav drops logout and links `/profil`: a stub `/profil` page with "Keluar" keeps logout reachable until S11 (#124).
- Sheet closes on Escape, scrim click and "Tutup"; focus returns to the opener (native `<dialog>`).
- Error Field shows icon plus text, never color alone.

### Tasks (each: implement, `npm run lint && npm test && npm run build && npx playwright test`)
- [x] T04 `components/ui/button.tsx`: same `buttonVariants` API, new tokens, 48/44px targets.
- [x] T05 `components/ui/chip.tsx`, `tab.tsx`.
- [x] T06 `components/ui/field.tsx`, `input.tsx`, `textarea.tsx`, `label.tsx`.
- [x] T07 `components/top-bar.tsx`, `bottom-nav.tsx` (4 tabs) plus `/profil` stub.
- [x] T08 `components/ui/sheet.tsx`.
