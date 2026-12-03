# AI Cost, Security & Performance (P3E)

## 1. Provider Quota & Circuit Breaker Architecture
- [providerResilience.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/providerResilience.ts) enforces global concurrency caps (`maxConcurrency = 2`), distinguishes per-minute `429`/`503` rate limits (`open_rate_limited`, 5–120s cooldown) from daily/project quota exhaustion (`open_quota_exhausted`, 15-minute cooldown), and tracks attempted requests, live completions, fallback sessions, and estimated INR cost.

## 2. Security & Privacy Controls
- **No PII leakage**: `P3fEvaluationDatasetStore` redacts emails, phone numbers, profile URLs, PAN/government IDs, and candidate names prior to storage.
- **User Isolation**: [20261203150000_p3e_career_plans.sql](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/migrations/20261203150000_p3e_career_plans.sql) enforces `auth.uid() = user_id` RLS across `SELECT`, `INSERT`, `UPDATE`, and `DELETE`, revoking `anon` and `public` access.
- **No Key Exposure**: `.env.local` remains gitignored and unprinted; production Supabase secrets and feature flags were untouched.
