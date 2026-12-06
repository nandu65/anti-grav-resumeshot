# AI Model Routing & Configuration — P5B Pre-Gate

## 1. Active `gemini-2.5-flash` Migration

Updated active runtime defaults from `gemini-2.5-flash` to `gemini-3-flash-preview` / `gemini-3.5-flash-lite`:
- [generate-resume/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/generate-resume/index.ts#L107): `"gemini-3-flash-preview"`
- [parse-resume/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/parse-resume/index.ts#L78): `"gemini-3-flash-preview"`
- [skill-gap/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/skill-gap/index.ts#L86): `"gemini-3-flash-preview"`
- [unifiedAiService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/unifiedAiService.ts#L216): fallback `"gemini-3-flash-preview"`
- [promptTemplates.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/promptTemplates.ts): updated `recommendedModel` to `"gemini-3.5-flash-lite"` / `"gemini-3-flash-preview"`
- [geminiEnrichment.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/geminiEnrichment.ts#L48-L55): added `"gemini-3.5-flash-lite"` and `"gemini-3.5-flash"` pricing entries while preserving historical `"gemini-2.5-flash"` ledger pricing entries in `aiUsage.ts` for backwards-compatible telemetry logs.
