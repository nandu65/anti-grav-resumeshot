# AI Security & Credential Audit

1. **Client Bundle Scan (`dist/assets/*.js`):** `Select-String` for `AIza|LOVABLE_API_KEY|GEMINI_API_KEY|SERVICE_ROLE` returned **0 matches**.
2. **Environment Variable Separation:** `.env` contains only public Supabase URL/publishable key and Logo.dev connector key; `GEMINI_API_KEY` resides exclusively in `.env.local` (not `VITE_`-prefixed).
3. **Error Probes (`artifacts/live_ai_validation_results.json`):**
   - Invalid API key: `HTTP 400` (`"API key not valid"`).
   - Non-existent model: `HTTP 404`.
   - `AbortController` cancellation: `abortCaught: true`.
4. **Factual Verifier (`atsEngineV3P3C`, `atsEngineV3P3D`, `atsEngineV4P4E`):** `13/13` tests passed, rejecting fabricated skills/metrics/ownership while accepting user-confirmed facts.
