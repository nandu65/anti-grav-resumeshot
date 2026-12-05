# P4E — Performance & Automated Test Results

## 1. Final Quality Gates (Post-Final Edit)

| Gate | Command | Exit Code | Result |
| :--- | :--- | :--- | :--- |
| Full Vitest Suite | `npm.cmd test -- --run --maxWorkers=1` | `0` | **31/31 test files passed, 150/150 tests passed** (`150.30s`) |
| P4E Suite | `npx.cmd vitest run src/test/atsEngineV4P4E.test.tsx` | `0` | **4/4 passed** (included in full suite, `1070ms`) |
| Deno Edge Handler Tests | `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts` | `0` | **6/6 passed** (`245ms`) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| ESLint (Modified Files) | `npx.cmd eslint src/lib/builder/builderSchemaV2.ts src/lib/builder/intelligentBuilderService.ts src/components/builder/IntelligentAssistantPanel.tsx src/lib/export/nativePdfExporter.ts src/lib/export/documentLayoutModel.ts src/lib/docxExport.ts src/lib/templates/p4cTemplates.tsx src/test/atsEngineV4P4E.test.tsx` | `0` | **0 errors, 0 warnings** |
| Production Build | `npm.cmd run build` | `0` | Built `dist/` in `40.91s` |
| Playwright P4E Workflows | `node verify_p4e_workflows.mjs` | `0` | Desktop + 360px/390px/768px passed; `0` page errors |

## 2. ATS Performance Assertion Profiling (`atsEngineV2P2ETailoringAndSecurity.test.ts`)

- **Node 24 Native Core Benchmark (`runAtsEngineV2Core`, 25 runs, `bypassCache: true`):** Cold run 1 = `70.15ms`; warmed runs 2–25 = **`8.40ms` p50**, **`13.04ms` p95**.
- **Vitest `jsdom` Measurements:** Earlier standalone/full-suite runs measured `30.33ms`–`38.63ms` under `jsdom` + CPU contention; in the final `--maxWorkers=1` full suite run, `atsEngineV2P2ETailoringAndSecurity.test.ts` **passed** (`2/2` tests in `261ms`).
