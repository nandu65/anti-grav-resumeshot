# P4D.2 — Root Cause Analysis & Parser Corrections

## 1. Inspected P4D.1 Failed Artifacts

Inspection of `P4D1_EXPORT_CORRECTIONS_VALIDATION/samples/reimport_pdf_canonical.json` and `reimport_docx_canonical.json` confirmed seven field-level defects:

1. **Multi-column false positive on right-aligned dates / academic tables:** `detectColumnLayout` in `src/lib/ats-engine-v2/parsing/documentParser.ts` treated single-column resumes with right-aligned dates or table cells as `multiColumn: true`, pushing right-side cells to the bottom under `leadership`.
2. **Flattened PDF table cells:** `reconstructPageText` joined horizontal gaps (`gap >= 14`) with `" "`, merging degree, institution, year, and score into one string.
3. **Flattened DOCX OOXML tables and stripped bullets:** DOCX extraction relied on Mammoth `rawRes.value`, which flattened `<table>` cells with `\n\n` (causing `"Institution"` fallback) and stripped `<li>` markers (splitting `M&A Valuation Capstone` and its bullet into two projects).
4. **Unparsed `"Company, Location"` and trailing `·`:** `parseExperienceBlock` in `src/lib/ats-engine-v2/extraction/resumeExtractor.ts` did not split `"Acme Capital Advisors, Mumbai"` into `company` and `location`, nor strip trailing `·`.
5. **Education `gpa` & `status` pollution + `%` regex boundary bug:** `resumeExtractor.ts` stored raw pipe-delimited lines in `details`, `canonicalResumeToBuilderV2` in `src/lib/builder/builderSchemaV2.ts` copied `details` into `gpa` and defaulted missing dates to `"completed"`, and `\b(\d{2}(?:\.\d+)?\s*%)\b` failed to match `95.2%` / `94.6%` because `%` is a non-word character.
6. **Leadership `"X — X"` duplication:** `resumeExtractor.ts` assigned the same line to both `role` and `organization`, and `builderSchemaV2.ts` formatted `${role} — ${organization}` unconditionally.

## 2. Implemented Code Changes

- `src/lib/ats-engine-v2/parsing/documentParser.ts`:
  - Refined `detectColumnLayout` to avoid false multi-column classification on right-aligned dates and table rows.
  - Updated `reconstructPageText` to join table-cell gaps (`gap >= 14`) with `" | "`.
  - Added `extractStructuredTextFromDocxHtml(htmlRes.value)` to preserve `<table>` rows as pipe-delimited lines and `<li>` items with `• ` prefixes.
- `src/lib/ats-engine-v2/extraction/resumeExtractor.ts`:
  - Updated `parseExperienceBlock` (`const rolePart`) to split `"Company, Location"` cleanly (excluding corporate suffixes `Inc/Ltd/LLC/LLP/Corp/Pvt/Co`) and strip trailing `·`.
  - Fixed education row parsing (`institution`, clean `gpa` including percentages without trailing `\b`, clean `details`).
  - Fixed project tech-stack extraction and leadership role/organization parsing.
- `src/lib/builder/builderSchemaV2.ts`:
  - Updated `canonicalResumeToBuilderV2` so `gpa` reads `ed.gpa || ""` without falling back to `ed.details`, `status` distinguishes `pursuing` vs `completed` vs `unknown`, and `leadership` only joins `role — org` when both are non-empty and distinct.
