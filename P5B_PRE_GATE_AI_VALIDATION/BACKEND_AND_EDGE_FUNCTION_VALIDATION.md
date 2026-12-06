# Backend & Edge Function Validation

- **Local Environment:** `deno 2.7.11` is installed; `supabase` CLI is **not** installed and `supabase/.env` does **not** exist locally.
- **Mocked Handler Tests:** `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts` **passed (`6/6`, `205ms`)**, verifying 401 auth rejection, 403 feature flag, 400/413 zero-credit failure, cross-user cache isolation, and atomic reservation logic against mocked DB/RPC.
- **Shared AI Client (`supabase/functions/_shared/aiClient.ts`):** Uses `gemini-3-flash-preview` with 404 fallback to `gemini-flash-latest`. **Gap Identified:** `callAi` lacks explicit `AbortController` timeout and `429` `Retry-After` / exponential backoff handling for live bursts.
- **Live Connectivity Classification:**
  - A. Direct Development API: **Verified (`gemini-3-flash-preview`, `5 RPM` Free Tier)**.
  - B/C/D/E. Local Edge Runtime / Live Supabase Staging / Production: **Blocked / Unverified offline**.
