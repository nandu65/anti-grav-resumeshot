# P2B.1 Hardening Summary — ATS Engine 2.0

**Branch**: `p2b-ats-engine-implementation`  
**Engine Version**: `2.0.0` | **Schema Version**: `2.0.0` | **Scoring Config**: `2.0.0`

## 1. Key Gaps Resolved
1. **True Backend Integration (Zero Duplicated Scoring Code)**:
   - Separated browser/Node binary parsers ([documentParser.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/parsing/documentParser.ts)) from the pure-TS text/builder parser ([textParser.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/parsing/textParser.ts)) and pure-TS orchestrator ([coreEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/coreEngine.ts)).
   - Added Deno import map ([deno.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/deno.json)) and updated [ats-score-v2/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score-v2/index.ts) to execute `runAtsEngineV2Core` directly on the server.
2. **Dynamic Multi-Industry Skill Intelligence**:
   - Expanded curated taxonomy ([taxonomy.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/skills/taxonomy.ts)) to **117 unique canonical skills** with structured `skillId`s (`esco_curated:*`, preserving `+`/`#` for `C++` and `C#`) across Finance, Accounting, Banking, Consulting, Marketing, Sales, HR, Operations, Healthcare, Legal, Design, Education, and Technology.
   - Implemented `extractUnseenSkillsFromJd()` in [skillNormalizer.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/skills/skillNormalizer.ts) to extract previously unseen requirements (`FastAPI`, `LangGraph`, `ISO 27001`, `SOX 404`) with `dynamic_jd:*` identifiers.
3. **Scoring Corrections**:
   - Unreadable/CID-corrupted documents now return **`jobCompatibility: null`** (never `0`) in [jobCompatibilityScorer.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/scoring/jobCompatibilityScorer.ts).
   - True equivalent skills (`equivalent_match`) receive **`1.0` multiplier** (same credit as `direct_match`), while `uncertain` receives `0.0`.
   - Added `mandatoryEligibilityStatus` (`eligible | missing_mandatory | unconfirmed | not_applicable`) to separate candidate compatibility from mandatory eligibility.
   - Eliminated education double-counting (`LL.B.` now maps to `bachelors` and satisfies `"Law degree"` without token mismatch) and removed bare `"compliance"` from `General Compliance` aliases so `"GDPR compliance"` does not spawn a phantom requirement.
4. **Real Gemini AI Enrichment (`geminiEnrichment.ts`)**:
   - Implemented `createGeminiEnrichmentProvider()` with Zod-validated structured JSON outputs, PII redaction (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`), prompt-injection guardrails, timeout fallback, and exact token/INR cost tracking.
