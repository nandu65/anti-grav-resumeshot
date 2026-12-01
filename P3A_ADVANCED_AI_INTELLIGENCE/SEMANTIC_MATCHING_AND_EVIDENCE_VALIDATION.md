# Semantic Matching & Evidence Validation (P3A)

## 1. Candidate Evidence Graph ([candidateEvidenceGraph.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/intelligence/candidateEvidenceGraph.ts))
- Extracts `ExtractedResumeFact[]` with `factId`, `originalExcerpt`, `sourceSection`, `sourceLocation`, `normalizedFact`, `classification`, `confidence`, and `isInferred`.
- Connects `candidate`, `employment`, `employer`, `job_title`, `responsibility`, `achievement`, `skill`, `project`, `education`, `certification`, `industry`, `period`, and `requirement` nodes via typed edges (`WORKED_AT`, `HELD_TITLE`, `DURING_PERIOD`, `ACHIEVED_OUTCOME`, `DEMONSTRATES_LEADERSHIP`, `USED_SKILL`, `SUPPORTS_REQUIREMENT`).

## 2. 10-Step AI Evidence Validation Layer ([evidenceValidator.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/evidenceValidator.ts))
Every AI claim (`StructuredAiClaim`) passes through:
1. Zod schema validation (`StructuredAiEnrichmentSchema`).
2. Source excerpt existence verification against normalized resume text.
3. Evidence ID & source section verification.
4. Rejection of unsupported metric/certification additions.
5. Contradiction checks against explicit resume statements.
6. Negation & aspirational filtering (`interested in learning`, `no experience`, `planning to`).
7. Related-vs-equivalent enforcement (`Tally` != `SAP FICO`, `General Compliance` != `AML`; while allowing `DCF` -> `Financial Modeling`).
8. Unsupported qualification rejection.
9. Conservative conflict resolution against deterministic `RequirementMatch[]`.
10. Full `ValidationAuditEntry[]` (`accepted`, `rejected`, `downgraded_to_uncertain`) and `unsupportedInferenceRate` tracking.

## 3. Root-Cause Fixes in Matching & Normalizer
- Fixed `matchingEngine.ts` so specific tools (`Salesforce`, `HubSpot`, `SAP`) are not penalized by generic category words (`CRM`, `ERP`) in the same requirement, and stripped leading `"N+ years in"` prefixes in fallback token overlap.
- Reverted an overly broad Title-Cased phrase extractor after P3A's comparative benchmark caught it splitting multi-word requirements and dropping recall (`0.8070` -> `0.6901`).
