# Live AI Reliability, Cost & Performance (P3F)

## 1. Provider Quota & Reliability Timeline
- **P3A Connectivity**: `7` successful live `gemini-3-flash-preview` calls.
- **P3B Tailoring**: `8/30` live completions (`429` rate limits).
- **P3C Writing**: `17/30` live completions (`4,908` input / `3,077` output / `9,173` thinking tokens, `₹2.664085` total).
- **P3D / P3E / P3F**: Development `GEMINI_API_KEY` hit project/daily `HTTP 429` quota exhaustion (`gemini-3-flash-preview`) and `HTTP 503` (`gemini-flash-latest`).
- **Circuit Breaker**: `ProviderCircuitBreaker` ([providerResilience.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/providerResilience.ts)) detects hard quota exhaustion (`open_quota_exhausted`), stops redundant retries, and routes cleanly to deterministic fallback without fabricating live AI calls.
