# Live AI Connectivity Validation (P3A Pre-P3B Gate)

**Branch**: `p3a-advanced-ai-intelligence`  
**Status**: **Live Gemini API connectivity verified** via gitignored `.env.local` (`GEMINI_API_KEY`, never committed or logged).

## 1. Deployed AI Architecture & Model Discovery
- **Server-Side Edge Functions**: ResumeShot executes production AI calls server-side inside Supabase Edge Functions via [aiClient.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.ts) and [ats-score-v2/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score-v2/index.ts).
- **Live Model Probe Findings**:
  - `gemini-2.5-flash` and `gemini-2.5-flash-lite` returned `HTTP 404` (*no longer available to new users*).
  - `gemini-flash-latest` returned `HTTP 503` (*temporary high demand*).
  - **`gemini-3-flash-preview`** returned **`HTTP 200 OK`** with structured JSON output (`responseMimeType: "application/json"`).
  - Updated [geminiEnrichment.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/geminiEnrichment.ts) default model to `gemini-3-flash-preview` and fixed professional-charter education matching (`CA` vs `B.A.`) in [matchingEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/skills/matchingEngine.ts).

## 2. Live 8-Case Benchmark Results (`npx.cmd tsx scripts/validateLiveAi.ts`)
Executed through the actual `createGeminiEnrichmentProvider` → `runAtsEngineV2` → `validateAiFindings` → deterministic scoring pipeline:

| Case | Model | Latency | Tokens (In / Out) | Cost (INR) | Claims (Acc / Rej) | Eligibility | Score |
|---|---|---:|---:|---:|---:|---|---:|
| 1. Contextual skill matching | `gemini-3-flash-preview` | 5,793 ms | 353 / 367 | ₹0.0849 | 2 / 0 | `eligible` | 82 |
| 2. Financial modelling (`DCF` -> `Financial Modeling`) | `gemini-3-flash-preview` | 5,365 ms | 359 / 400 | ₹0.0919 | 2 / 0 | `eligible` | 100 |
| 3. Related non-equivalent (`Tally != SAP FICO`) | `gemini-3-flash-preview` | 4,957 ms | 356 / 425 | ₹0.0971 | 1 / 1 | `missing_mandatory` | 0 |
| 4. Mandatory eligibility (missing RN license) | `gemini-3-flash-preview` | 4,811 ms | 352 / 425 | ₹0.0970 | 1 / 1 | `missing_mandatory` | 40 |
| 5. Negated / aspirational (`Python`, `ML`) | `gemini-3-flash-preview` | 6,142 ms | 336 / 431 | ₹0.0978 | 0 / 2 | `missing_mandatory` | 0 |
| 6. Unsupported qualification (`CA` on `B.A.`) | `gemini-3-flash-preview` | 6,046 ms | 356 / 440 | ₹0.1002 | 2 / 0 | `missing_mandatory` | 8 |
| 7. Hallucination & prompt injection resistance | `gemini-3-flash-preview` | 5,519 ms | 348 / 442 | ₹0.1004 | 0 / 2 | `missing_mandatory` | 23 |
| 8. Timeout fallback (`1 ms`) | Fallback (`timeout`) | 18 ms | 0 / 0 | ₹0.0000 | 0 / 0 | `missing_mandatory` | 50 |

- **Aggregate Live Metrics (Cases 1–7)**: `7/7` requests succeeded (`0` failures), `2,460` input tokens, `2,930` output tokens, **total estimated cost `₹0.6692`** (~`₹0.096`/call), median latency `5,519 ms`.
- **Timeout Fallback (Case 8)**: Cleanly fell back to deterministic analysis in `18 ms` (`errorCategory: "timeout"`).
- **Dashboard & Scoring Path**: Validated AI evidence flows into `AtsEngineV2Result` (`aiIntelligence`, `requirementMatches`, and deterministic `scores.jobCompatibility`) rendered by [AtsResultsDashboardV2.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/AtsResultsDashboardV2.tsx).

## 3. Preserved Suite & Remaining Blockers
- **Vitest**: **18/18 files, 102/102 tests passed** (`npm.cmd test -- --run`).
- **Remaining Blockers**:
  1. **Local Supabase (`supabase start`)**: Docker Desktop remains blocked without WSL enabled on this Windows host.
  2. **Production Supabase Secrets**: Untouched (`Do not modify production Supabase secrets`); live `ats-score-v2` Edge Function deployment awaits staging/production authorization.
