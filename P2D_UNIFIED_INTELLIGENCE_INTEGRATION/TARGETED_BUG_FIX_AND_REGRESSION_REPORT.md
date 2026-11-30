# Targeted Bug Fix & Regression Report (P2D)

1. **Mandatory Eligibility Contradiction (`coreEngine.ts`)**:
   - **Root Cause**: `coreEngine.ts` only checked `missing_evidence` and `uncertain` for mandatory items, causing `"partially_matched"` (`Docker and Kubernetes`) to display `Eligible`.
   - **Fix**: Only `direct_match`, `equivalent_match`, `contextually_supported`, and `not_applicable` satisfy mandatory items. Partial or missing mandatory items now report `missing_mandatory` (`Action Needed`), and `mentioned_without_evidence` / `uncertain` report `unconfirmed`.
2. **Docker & Kubernetes Matching (`matchingEngine.ts`)**:
   - **Root Cause**: `Kubernetes` was demonstrated in Experience (`direct_match`) while `Docker` was listed only in Skills (`mentioned_without_evidence`), yet `explanation` printed `"Partially matched (1/2 concepts)"` without attributing both skills.
   - **Fix**: Tracks `experiencedSkills`, `listedOnlySkills`, and `missingSkills` per requirement with proportional weighting (`(1.0 + 0.30)/2`) and explicit attribution: `"Recognized 2/2 concept(s) — demonstrated in experience/projects: Kubernetes; listed in skills only (no hands-on experience bullet): Docker."`
3. **Writing Intelligence False Negatives (`writingAnalyzer.ts`)**:
   - **Root Cause**: `STRONG_ACTION_VERBS` lacked `"deployed"`; percentage regex `\b\d+%\b` failed before trailing `.` (`45%.`); `transaction_count` missed `2M+ requests`; `zero downtime` wasn't matched independently of team size.
   - **Fix**: Added `"deployed"`, `"migrated"`, `"audited"`, etc.; fixed percentage lookaround `(?<!\w)\d+(?:\.\d+)?\s*(?:%|percent)(?!\w)`; added K/M/B (`2M+`), spelled-out numbers, `zero downtime`, INR Lakhs/Crores, and process/risk outcomes. Technology profile bullets now score `100%` action verbs, `100%` impact, `0` false warnings.
4. **Contradictory Document Diagnostics (`documentDiagnostics.ts`, `recruiterQualityScorer.ts`, `DocumentDiagnosticsPanel.tsx`)**:
   - **Root Cause**: Unreadable CID text kept `readingOrderConfidence = 0.98`, returned `recruiterQuality = 0`, and passed `!isCorrupted`.
   - **Fix**: Unreadable docs now return `jobCompatibility: null`, `recruiterQuality: null`, `readingOrderConfidence: null`, append `reading_order_check` / `section_extraction_check` / `contact_extraction_check` to `unavailableDiagnostics`, and report `Passed Checks (0)`.
5. **Raw-Text Table False Positives (`textParser.ts`)**:
   - **Root Cause**: `/\|.+\|/` triggered on single-line pipe headers (`Role | Company | Jan 2021 - Present`).
   - **Fix**: Requires explicit Markdown separator (`\|[\s:|-]+\|`) or `>= 3` multi-column tab lines.
6. **Uncalibrated Confidence & UI State Isolation (`AtsResultsDashboardV2.tsx`, `ThreeScoreCards.tsx`)**:
   - Explicitly labels confidence as `"Est. X% conf. (uncalibrated)"`, sets `isConfidenceCalibrated: false`, deduplicates evidence excerpts, and keys `WritingQualityPanel` / `RecommendationsAndComparePanel` by `result.analysisId`.
