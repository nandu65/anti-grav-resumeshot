# Cover Letter Architecture & Claim-Level Factual Verification (P3D)

## 1. Evidence-First Pipeline
Implemented in [coverLetterEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/coverLetter/coverLetterEngine.ts):
1. Builds or reuses [JobApplicationContext](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/context/jobApplicationContext.ts) (`CandidateEvidenceGraph`, `CanonicalResume`, `StructuredJobDescription`).
2. Builds a `CoverLetterPlan` selecting verified candidate strengths, verified company claims (if available), writing mode (`9` modes), length (`short` | `standard` | `detailed`), and career persona (`9` personas).
3. Generates structured paragraphs (`salutation`, `opening`, `experience_alignment`, `company_motivation`, `closing`) via `gemini-3-flash-preview` or clearly labelled deterministic role-specific fallback when offline/unavailable.
4. Verifies every paragraph via `verifyCoverLetterParagraph`, supporting single-paragraph regeneration and live revalidation on manual edits (`revalidateEditedCoverLetterParagraph`).

## 2. Shared P3C Factual Verifier Integration & Guardrails
- Reuses `createImmutableFactSnapshot` and `verifyTailoringSuggestion` from [factualVerifier.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/tailoring/factualVerifier.ts) for candidate facts.
- Separately validates company claims and URLs against `CompanyIntelligenceReport.claims` & `sources` (masking verified company URLs/metrics from candidate-only checks so company facts neither false-positive nor masquerade as candidate experience).
- Blocks: invented hiring manager names (`Dear <Name>` without confirmation), fabricated referrals, fabricated company revenue/profits, invented URLs, and flags unsupported admiration/product usage (`requires_confirmation`) and outdated company developments.

## 3. Independent 16-Case Factual Verifier Benchmark
- Executed in [atsEngineV3P3D.test.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3D.test.tsx); raw output in [p3d_factual_verifier_benchmark.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3D_COVER_LETTER_COMPANY_INTELLIGENCE/artifacts/p3d_factual_verifier_benchmark.json).
- **Results**: `16` cases (`5` expected pass, `11` expected reject/confirm) -> **`tp=5, fp=0, tn=11, fn=0` (`precision=1.0, recall=1.0`)**.
