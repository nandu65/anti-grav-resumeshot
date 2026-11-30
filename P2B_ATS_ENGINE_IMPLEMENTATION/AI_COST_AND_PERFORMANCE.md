# AI Cost and Performance Analysis

## 1. Deterministic-First Architecture
ATS Engine 2.0 runs the entire parsing, diagnostics, extraction, matching, experience deduplication, writing analysis, and three-score computation **deterministically without requiring an LLM call**.

- **Observed Average Deterministic Latency**: `2.59 ms` per resume/JD pair (measured across 100 benchmark pairs).
- **AI Cost for Deterministic Core**: `₹0.00` (0 input tokens, 0 output tokens).

## 2. Selective AI Enrichment & Cost Controls
When an optional `AiEnrichmentProvider` is supplied:
- **PII Redaction**: `redactPiiForAi()` strips email addresses and phone numbers before any text leaves the server.
- **Prompt Injection Defense**: `sanitizeUntrustedText()` neutralizes instruction-override patterns and bounds input length (`80,000` chars resume, `40,000` chars JD).
- **Timeout & Graceful Fallback**: Enforces `aiTimeoutMs` (default `8000 ms`) via `Promise.race`; on timeout or error, sets `performance.aiFallbackUsed = true` and returns the full deterministic 3-score analysis without failing the user request or burning extra scan credits.
- **User-Isolated Caching & Deduplication**: `UserIsolatedAnalysisCache` caches results keyed by `userId:engineVersion:scoringVersion:contentHash` (10-minute TTL) and deduplicates concurrent identical requests.
