# AI Cost & Performance Report — P5B Pre-Gate

## 1. Latency Measurements (Observed Live Probes)

From [gemini_model_comparison.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/benchmarks/gemini_model_comparison.json) and [live_6_features_and_company_grounding.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/artifacts/live_6_features_and_company_grounding.json):

- `gemini-3.5-flash-lite` feature probes: `665ms` (`jd_extraction`), `822ms` (`skill_gap`), `872ms` (`career_intelligence`), `1054ms` (`achievement_discovery`), `1240ms` (`interview_prep`).
- `gemini-3-flash-preview` complex synthesis: `3366ms` (`cover_letter`), `5428ms` (benchmark schema probe).

## 2. Cost & Quota Controls

- High-frequency, structured extraction/scoring prompts route to `gemini-3.5-flash-lite` rather than `gemini-3-flash-preview` or `gemini-3.5-flash`.
- `aiClient.ts` caps `maxRetries` at `2`, `timeoutMs` at `15000ms`, `totalBudgetMs` at `30000ms`, and `parseRetryDelayMs` wait at `15000ms`, preventing runaway retry loops or hung edge function invocations.
- Pricing tables in [geminiEnrichment.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/geminiEnrichment.ts) include `gemini-3.5-flash-lite` and `gemini-3.5-flash` alongside historical `gemini-2.5-flash` entries.
