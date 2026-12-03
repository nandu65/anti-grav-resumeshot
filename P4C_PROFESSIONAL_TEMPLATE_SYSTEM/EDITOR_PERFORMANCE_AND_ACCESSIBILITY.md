# Editor Performance and Accessibility

## Measured Browser Performance (`artifacts/editor_performance_browser.json`)
- **Initial Load (`/tools/resume-builder`):** `3295 ms`
- **Gallery Initial Render:** `171 ms`
- **Formatting Panel Toggle:** `468 ms`
- **Paper Size Switch (A4 ↔ US Letter):** `389 ms`
- **Template Switch (`indian-mba-placement`):** `1567 ms`

## Accessibility Findings
- **Implemented:** Keyboard-accessible `ArrowUp`/`ArrowDown` reordering for sections and education entries, `aria-pressed` template cards and category filters in `TemplateSwitcherModal.tsx`, `aria-label` controls for zoom, visibility toggles, and completion status.
- **Remaining Finding:** Playwright logged 2 Radix `DialogContent requires a DialogTitle` console warnings when opening the mobile preview `Sheet`; `pageErrors` was `0`.
