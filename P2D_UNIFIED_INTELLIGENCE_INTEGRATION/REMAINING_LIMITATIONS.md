# Remaining Limitations (P2D)

1. **Live Remote Supabase Deployment**: No production or remote Supabase deployment was executed (`Do not deploy to production`); database migrations and `ats-score-v2` durable idempotency were verified via schema inspection and Deno handler tests with injected stateful DB mocks.
2. **OCR for Scanned PDFs**: Image-only PDFs are detected and surfaced with `Unavailable` scores (`null`); OCR remains out of scope.
3. **100-Pair Synthetic Benchmark Shifts**: Separating partial skill matches by per-concept experience vs listed-only weight shifted the synthetic `career_switcher` profile from `83` to `87` (above its original `85` ceiling), yielding `80/100` in-band on the frozen dataset vs V1's `70/100`; weights were intentionally NOT tuned on benchmark bands.
4. **Authenticated Dashboard / History Live Session**: Because local Supabase Edge runtime is not running on this machine, authenticated `/dashboard` and `/results/:id` V2 persistence flows were verified via Deno Edge Function integration tests + Vitest schema/client tests rather than a live Supabase project session.
