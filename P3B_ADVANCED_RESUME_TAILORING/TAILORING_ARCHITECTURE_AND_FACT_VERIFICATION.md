# Tailoring Architecture & Factual Verification (P3B)

## 1. 14-Step Controlled Pipeline ([tailoringEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/tailoring/tailoringEngine.ts))
1. Parse original resume (`runAtsEngineV2` / `parseTextOrBuilderInput`).
2. Extract canonical candidate facts + build `CandidateEvidenceGraph` + create immutable `CandidateFactSnapshot`.
3. Analyze target JD (`extractStructuredJobDescription`).
4. Run ATS Engine `2.1.0` baseline.
5. Identify relevant evidence, underrepresented competencies, and missing non-rewritable qualifications.
6. Build `TailoringOptimizationPlan`.
7. Generate structured suggestions via `createGeminiTailoringAdapter` (`gemini-3-flash-preview`, PII-redacted) or deterministic fallback.
8. Validate every suggestion through `verifyTailoringSuggestion`.
9. Present suggestions for user review in [TailoringWorkspaceV2.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/TailoringWorkspaceV2.tsx).
10. Apply only accepted/confirmed non-rejected suggestions to an isolated working copy (`applyAndReanalyzeTailoring`).
11. Reanalyze working copy under identical engine/config version and display measured before/after deltas.
12. Persist approved versions separately in `public.tailored_resume_versions`.

## 2. Semantic Factual Consistency Rules ([factualVerifier.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/tailoring/factualVerifier.ts))
Verified via [atsEngineV3P3B.test.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3B.test.tsx):
- `Assisted with` / `Participated in` → `Led` / `Owned` / `Spearheaded`: **`rejected_unsupported`** (`ownership_inflation`).
- `Supported a 5-person team` → `Managed 5 employees`: **`rejected_unsupported`** (`management_inflation`).
- `Used Excel` → `Advanced Excel expert`: **`rejected_unsupported`** (`proficiency_inflation`).
- `Reviewed financial statements` → `Prepared audited financial statements`: **`rejected_unsupported`** (`responsibility_distortion`).
- `Reduced processing time` → `Reduced processing time by 35%`: **`requires_confirmation`** (`metric_fabricated`).
- `Tally ERP` → `SAP FICO`: **`rejected_unsupported`** (`related_tool_equated`).
- Honest wording refinements: **`verified_wording`**.
