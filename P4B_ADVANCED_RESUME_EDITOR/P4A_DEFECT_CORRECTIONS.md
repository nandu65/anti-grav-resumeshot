# P4A Defect Corrections

## 1. Missing Candidate Name on Pipe-Separated DOCX Headers
- **Root Cause:** `extractContact` in `src/lib/ats-engine-v2/extraction/resumeExtractor.ts` evaluated full header lines without splitting inline delimiters, causing lines like `"Aarav Mehta | aarav.synth@example.com | +91 9876543210"` to be treated as contact-only lines.
- **Fix:** Split header lines on `[|•·]` before running name/headline heuristics.
- **Verification:** Verified in `src/test/atsEngineV4P4B.test.tsx` and Playwright `verify_p4b_ui.mjs` (`extractedName: "Aarav Mehta"`).

## 2. Literal `"undefined"` Strings in Template Rendering
- **Root Cause:** `Editable` in `src/lib/resumeTemplates.tsx` assigned `ref.current.innerText = value` directly when `value` was `undefined`.
- **Fix:** Added `safeVal` normalization in `Editable` to coerce `undefined`, `null`, `"undefined"`, `"null"`, `"NaN"`, and `"Invalid Date"` to `""`.
- **Verification:** All 29 templates tested with incomplete optional fields in `atsEngineV4P4B.test.tsx` (`hasUndefinedText: false` across `29/29` templates) and Playwright (`hasUndefinedLiteral: false`).

## 3. Blank White Cards in Full-Page Template Gallery
- **Root Cause:** `TemplateMiniPreview` in `src/lib/resumeTemplates.tsx` used `contentVisibility: "auto"`, causing off-screen cards to skip painting during full-page screenshots.
- **Fix:** Removed `contentVisibility: "auto"` from `TemplateMiniPreview`.
- **Verification:** Visually confirmed in `P4B_ADVANCED_RESUME_EDITOR/screenshots/p4b_template_gallery_1440.png` — all 29 template thumbnails render cleanly.
