# PDF Generation and Font Embedding

- **Module:** `src/lib/export/nativePdfExporter.ts` (`PDF_RENDERER_VERSION = "2.0.0-vector"`)
- **Font Mapping:** `resolvePdfFontFamily` maps sans-serif stacks to `helvetica`, serif stacks (Georgia/Times) to `times`, and monospace stacks to `courier`.
- **Unicode Handling:** `normalizePdfText` preserves Latin-1 accented characters and normalizes `₹` -> `INR `, `€` -> `EUR `, `£` -> `GBP `, smart quotes, and em/en-dashes to avoid CID corruption in standard Type1 PDF fonts. Verified via `pdfjs-dist` with `hasReplacementGlyphs: false`.
