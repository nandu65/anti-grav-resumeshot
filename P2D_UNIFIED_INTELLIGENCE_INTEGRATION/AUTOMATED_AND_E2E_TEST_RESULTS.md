# Automated & E2E Test Results (P2D)

Executed after final code edits on branch `p2d-unified-intelligence`:

1. **Vitest (`npm.cmd test`)**: **14/14 files, 87/87 tests passed**
   - 61 existing regression tests (templates, RBAC, SSRF, parser, export integrity)
   - 11 ATS Engine 2.0 core & benchmark tests (`atsEngineV2.test.ts` — `80/100` in-band vs V1 `70/100` on frozen dataset; `+4pt` shift on `career_switcher` documented from accurate 0.5x partial skill credit)
   - 5 P2B.1 hardening tests (`atsEngineV2Hardening.test.ts`)
   - 5 P2C Dashboard UI tests (`atsDashboardV2.test.tsx`)
   - 5 P2D targeted bug fix & cross-tool consistency tests (`atsEngineV2P2D.test.tsx`)
2. **Deno Edge Function Tests (`deno test`)**: **5/5 passed (376 ms)** on `supabase/functions/ats-score-v2/index.test.ts`.
3. **TypeScript (`npx.cmd tsc --noEmit`)**: **0 errors**.
4. **Targeted ESLint** (`ats-engine-v2`, `atsService.ts`, `components/ats-v2`, `atsEngineV2P2D.test.tsx`): **0 errors**.
5. **Vite Production Build (`npm.cmd run build`)**: **Exit 0**.
6. **Playwright E2E (`http://localhost:4173`)**:
   - Verified `/dev/ats-v2`, `/tools/skill-gap`, `/tools/diff`, `/tools/recruiter-view`, `/tools/ats-compare`, `/tools/keyword-density`, `/`, and `/tools/resume-builder`.
   - Mobile `390px` horizontal overflow: `false` (`scrollWidth: 390 === innerWidth: 390`), console errors: `0`, page errors: `0`.
   - Captured 11 screenshots in `P2D_UNIFIED_INTELLIGENCE_INTEGRATION/screenshots/`.
