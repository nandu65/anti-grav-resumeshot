# P4D.2 — Executive Summary: Final Field-Level Round-Trip Corrections

**Branch:** `p4d2-final-roundtrip-corrections` (branched from `p4d1-export-corrections-validation` `8e6f4b6`)
**Scope:** Narrowly scoped field-level round-trip extraction, parser, and builder-mapping corrections without adding templates, altering working export architecture, or starting P4E.

## Summary of Fixes Verified

1. **PDF Academic Table Extraction (`documentParser.ts` + `resumeExtractor.ts` + `builderSchemaV2.ts`):**
   - Fixed `detectColumnLayout` so single-column resumes containing right-aligned dates or academic table columns are no longer misclassified as multi-column layouts.
   - Updated `reconstructPageText` to join horizontally separated table cells (`gap >= 14`) with `" | "` instead of spaces.
   - Fixed percentage regex boundary (`\b(\d{2,3}(?:\.\d+)?\s*%)` without trailing `\b`) so `95.2%` (Class XII) and `94.6%` (Class X) extract cleanly into `gpa` alongside `8.9 CGPA` and `8.7 CGPA`.
   - Fixed `canonicalResumeToBuilderV2` so `gpa` no longer falls back to raw `details`, and `status` distinguishes `pursuing` vs `completed` vs `unknown`.

2. **DOCX Table & Bullet Preservation (`documentParser.ts`):**
   - Added `extractStructuredTextFromDocxHtml(htmlRes.value)` using Mammoth's HTML output so OOXML `<table>` rows are preserved as pipe-delimited lines and `<li>` items retain `• ` bullet prefixes, eliminating `"Institution"` fallback and preventing `M&A Valuation Capstone` from splitting into two projects.

3. **Internship Location/Dates & Leadership Deduplication (`resumeExtractor.ts` + `builderSchemaV2.ts`):**
   - Split `"Acme Capital Advisors, Mumbai"` into `company: "Acme Capital Advisors"` and `location: "Mumbai"` (guarding corporate suffixes such as `Inc/Ltd/LLC/LLP/Corp/Pvt/Co`), and stripped trailing `·` separators.
   - Fixed leadership parsing and `canonicalResumeToBuilderV2` formatting so `"X — X"` role/organization duplication no longer occurs.

## Verification Highlights

- `src/test/atsEngineV4P4D2.test.ts`: **3/3 passed** (Indian MBA Placement PDF & DOCX field-level round-trip, 12 diverse fictional generalization fixtures, and 35-template targeted field extraction + geometry validation).
- Playwright Matched Preview & PDF Export Fidelity (`verify_p4d2_fidelity.mjs` against production `vite preview`): **5/5 templates** (`modern`, `indian-mba-placement`, `sidebar-dark`, `harvard-classic`, `academic-cv`) rendered `Aarav Mehta` and `IIM Example` and exported valid `%PDF-` files (`79,395`–`80,124` bytes).
- Quality Gates: `tsc --noEmit` (**0 errors**), `eslint` on modified files (**0 errors**), Deno edge handler tests (**6/6 passed**), Production `vite build` (**succeeded**), Full Vitest suite `--maxWorkers=1` (**28/29 files, 142/143 tests passed**; the sole failure was `atsEngineV2P2ETailoringAndSecurity.test.ts` latency `p50` micro-benchmark `41.46ms` vs `< 25ms`).
