# Mobile & Accessibility Audit

Evidence: `artifacts/mobile_element_audit.json`, `accessibility/a11y_audit.json`, `screenshots/mobile/*.png`.

## Mobile Bounding-Box Findings
- **Landing (`320px`, `360px`):** `clippedRight: 1`, `smallTargets: 7`.
- **Builder (`320px`–`768px`):** `clippedRight: 8` at `320px`/`360px`, `7` at `390px`, `6` at `430px`, `4` at `768px`; `29`–`30` interactive targets `< 32px` (`p5a_builder_320.png` shows right-edge toolbar clipping).
- **Pricing (`320px`–`768px`):** `clippedRight: 0`, `smallTargets: 3`.

## Accessibility Findings (WCAG 2.2 AA Audit)
- `/auth`: `h1Count: 0` (missing primary `<h1>`).
- `/builder`: `h1Count: 18` (template mini-previews render `<h1>` tags).
- Unlabeled form inputs: `cover-letter` (`2`), `ats-compare` (`2`), `landing` (`1`), `builder` (`1`).
- Positive: `unlabeledButtons: 0` and `missingAlt: 0` across all `14` audited routes.
