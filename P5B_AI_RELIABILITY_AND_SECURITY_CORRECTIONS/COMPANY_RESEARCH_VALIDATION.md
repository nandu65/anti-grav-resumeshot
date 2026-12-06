# Company Research Validation — P5B Pre-Gate

**Target Edge Function**: [company-brief/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/company-brief/index.ts)  
**Artifacts**:
- [live_6_features_and_company_grounding.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/artifacts/live_6_features_and_company_grounding.json)
- [live_company_grounding_isolated.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/artifacts/live_company_grounding_isolated.json)

## 1. Implementation Changes

Updated `supabase/functions/company-brief/index.ts` to:
- Pass `useSearchGrounding: !validatedUrl` to `callAi(...)` when the caller does not provide an explicit company URL.
- Enforce honest `research_mode` attribution:
  - `"fetched_url_grounded"` when a safe validated URL was fetched and sanitized.
  - `"search_grounded"` only when `aiResult.groundingSources` is non-empty.
  - `"unverified_model_knowledge"` when neither URL content nor `google_search` grounding chunks were returned.
- Include `grounding_sources` on the returned brief payload.

## 2. Live Search Grounding Probe Observation

- Both trailing `google_search` probes in the 8-probe sequence (`Infosys`, `HDFC Bank`) and a subsequent isolated 1-call `google_search` probe on `gemini-3-flash-preview` returned `HTTP 429` (`You exceeded your current quota, please check your plan and billing details`).
- This confirms two operational realities on the free-tier development key:
  1. `google_search` grounding quota on the free-tier key was exhausted during testing.
  2. Because `company-brief/index.ts` explicitly falls back to `research_mode = "unverified_model_knowledge"` whenever `groundingSources` is empty (and surfaces the `429` error cleanly through `aiClient.ts` without fabricating sources), unverified model output is never mislabeled as search-grounded.
