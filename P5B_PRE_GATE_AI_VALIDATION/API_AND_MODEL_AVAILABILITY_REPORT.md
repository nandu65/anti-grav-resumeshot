# API & Model Availability Report

Evidence artifact: `artifacts/live_ai_validation_results.json` (executed `2026-12-06T07:00:49Z` using `GEMINI_API_KEY` from `.env.local` via `x-goog-api-key` header).

## 1. Credential Presence (Values Redacted)
- `.env`: Public `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `VITE_LOVABLE_CONNECTOR_LOGO_DEV_API_KEY` only.
- `.env.local`: `GEMINI_API_KEY` present (`len=53`, unprefixed).
- `supabase/.env`: Not present.
- `LOVABLE_API_KEY`: Not configured in local environment.

## 2. Live Model Discovery (`GET /v1beta/models`)
- **Status:** `200 OK` (`763ms`), **`50` models** returned.
- **Flash Models Observed:** `gemini-3-flash-preview`, `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-flash-latest`, `gemini-flash-lite-latest`, `gemini-2.5-flash` (listed, but `generateContent` returns `404` for new users).

## 3. Model Structured JSON Probes
| Model | Status | Latency | Thinking Tokens | JSON Valid | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `gemini-3-flash-preview` | `200 OK` | `6428ms` | `222` | `true` | Recommended current default (`aiClient.ts:25`), Free Tier `5 RPM` cap |
| `gemini-2.5-flash` | `404` | `198ms` | — | `false` | Deprecated for new users; recommends `gemini-3.5-flash-lite` |
| `gemini-flash-latest` | `200 OK` | `56520ms` | `0` | `true` | Valid 404 fallback (`aiClient.ts:71`), high latency |
