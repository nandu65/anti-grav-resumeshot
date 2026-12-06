# Remaining AI Blockers

1. **Free Tier `5 RPM` Quota (`HTTP 429`):** Current `.env.local` `GEMINI_API_KEY` hits `limit: 5` requests/minute on `gemini-3-flash`. Concurrent multi-feature AI bursts fail with `429` unless upgraded or queued.
2. **`gemini-2.5-flash` Deprecation (`HTTP 404`):** Any legacy reference to `gemini-2.5-flash` fails with `404` for new keys (`gemini-3-flash-preview` or `gemini-3.5-flash-lite` required).
3. **`aiClient.ts` Missing `429` Backoff & Timeout:** `supabase/functions/_shared/aiClient.ts` handles `404` fallback, but not `429` `Retry-After` or `AbortController` request timeouts.
4. **Company Intelligence Live Web Search:** `company-brief` has no search-engine grounding tool; without an explicit company URL, it falls back to `unverified_model_knowledge`.
5. **Live Supabase Edge Function & DB Verification:** `supabase/.env` and local `supabase` CLI are absent; live PostgreSQL RLS, quota RPCs, and live Edge Function AI calls remain unverified until staging deployment.
