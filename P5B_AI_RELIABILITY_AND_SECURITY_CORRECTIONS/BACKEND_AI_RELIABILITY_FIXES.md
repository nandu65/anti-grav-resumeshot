# Backend AI Reliability Fixes — P5B Pre-Gate

**Target File**: [aiClient.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.ts)  
**Test File**: [aiClient.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.test.ts)

## 1. Hardening Implemented in `aiClient.ts`

- **Typed Error Classification (`AiClientError`)**: Distinguishes `invalid_credentials`, `rate_limited`, `timeout`, `model_unavailable`, `malformed_json`, `empty_response`, `cancelled`, and `provider_error` with optional HTTP `status` and `retryAfterMs`.
- **Bounded Timeouts & Cancellation**: Uses `AbortController` with per-request `timeoutMs` (`15000ms` default), `totalBudgetMs` (`30000ms` default), and caller `AbortSignal` propagation (`sleepWithAbort`).
- **Rate-Limit Backoff (`parseRetryDelayMs`)**: Parses HTTP `Retry-After` headers as well as Gemini error text (`retry in Xs`) and JSON (`"retryDelay": "Xs"`), bounded to `15000ms` max per wait, plus bounded exponential backoff with jitter across `maxRetries` (`2` default).
- **Zero Retry on Auth/Bad-Request**: `400`, `401`, and `403` fail immediately without wasting retry budget.
- **Model Fallback Chain**: Falls back across `gemini-3-flash-preview` -> `gemini-3.5-flash-lite` -> `gemini-flash-latest` on `404` / `429`.
- **Empty & Malformed JSON Guards**: Validates non-empty content and parses JSON when `jsonMode: true`, retrying or failing with `malformed_json` / `empty_response` instead of propagating corrupt strings.
- **Optional Search Grounding**: Supports `useSearchGrounding` (`tools: [{ google_search: {} }]`) and extracts `groundingSources` from `groundingMetadata.groundingChunks`.

## 2. Unit Test Verification

`deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/_shared/aiClient.test.ts`: **4 passed, 0 failed**.
