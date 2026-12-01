# AI Architecture & Provider Integration (P3A)

## 1. Existing AI Infrastructure Audit
- **Operational Provider Adapters**:
  - [geminiEnrichment.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/geminiEnrichment.ts): Supports direct Google Generative Language API (`GEMINI_API_KEY`, default `gemini-2.5-flash`) and Lovable AI Gateway (`LOVABLE_API_KEY`), with `temperature: 0` JSON mode and token/INR cost accounting (`computeGeminiCostInr`).
  - [aiClient.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.ts): Shared Deno Edge helper supporting `GEMINI_API_KEY` and `LOVABLE_API_KEY`.
- **Credential Status in Local Environment**:
  - Neither `GEMINI_API_KEY`, `GOOGLE_API_KEY`, nor `LOVABLE_API_KEY` is configured in `.env` or environment variables. Live Gemini calls remain **blocked**; all provider behaviors were tested via injectable `AiEnrichmentProvider` mocks, timeout simulation, and rate-limit retry harnesses.

## 2. Unified AI Provider & Task Routing ([unifiedAiService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/unifiedAiService.ts))
- **Deterministic Core (0 LLM Cost)**: Exact matching, synonyms, date calculations, document diagnostics, eligibility aggregation, Zod schema validation, and all three numeric scores (`Job Compatibility`, `ATS Readiness`, `Recruiter Quality`).
- **Selective AI Escalation (`routeAnalysisTasks`)**:
  - `skill_normalization` (`gemini-2.5-flash-lite`) when `unseenSkillCount > 0`.
  - `contextual_evidence_matching` (`gemini-2.5-flash`) when deterministic matches remain `partially_matched`, `transferable_related`, or `uncertain`.
  - `experience_reasoning` (`gemini-2.5-flash`) for `career_switcher` profiles.
  - `qualification_interpretation` (`gemini-2.5-flash`) for unconfirmed education/eligibility requirements.
- **Resilience Controls**: Enforces `maxInputChars` pruning, `timeoutMs` abort/timer cleanup, bounded `maxRetries` (rate-limit `429` only), error categorization (`timeout`, `rate_limited`, `invalid_schema`, `auth_error`, `network_error`, `provider_unavailable`), and automatic deterministic fallback.
