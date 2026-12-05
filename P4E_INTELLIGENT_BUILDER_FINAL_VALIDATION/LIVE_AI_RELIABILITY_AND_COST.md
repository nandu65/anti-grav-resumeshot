# P4E — Live AI Reliability & Cost

- **P4E Execution Mode:** All P4E browser and unit tests ran in deterministic fallback mode (`0` live Gemini API calls executed during P4E, `$0` cost, `0` paid scan credits consumed).
- **Provider Reliability & Quotas:** Existing P3A–P3F provider controls (bounded retries, timeout handling, deterministic fallback, and server-side quota enforcement in `supabase/functions/ats-score-v2`) remain intact. Live Gemini quota/rate-limit behavior is not newly re-measured in P4E and remains subject to provider quota limits documented in P3A/P3F.
