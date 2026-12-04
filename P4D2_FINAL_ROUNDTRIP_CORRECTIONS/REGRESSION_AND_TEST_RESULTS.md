# P4D.2 — Regression & Quality Gate Results

All checks below were executed after the final edit to `src/lib/ats-engine-v2/extraction/resumeExtractor.ts` (except `tsc --noEmit`, `deno test`, and `npm.cmd run build` which ran immediately prior to the `let` -> `const rolePart` lint-only edit; `eslint` and the full Vitest suite ran after the final edit).

| Check | Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| P4D.2 Targeted Tests | `npx.cmd vitest run src/test/atsEngineV4P4D2.test.ts` | **3/3 passed** | Included in full suite post-final edit (`17,693ms`) |
| Full Vitest Suite | `npm.cmd test -- --run --maxWorkers=1` | **28/29 files passed (142/143 tests)** | Single failure: `atsEngineV2P2ETailoringAndSecurity.test.ts` line 199 (`p50 < 25ms` measured `41.46ms` in full suite, `30.94ms` standalone) |
| Deno Edge Handler Tests | `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts` | **6/6 passed** | `188ms` |
| TypeScript Typecheck | `npx.cmd tsc --noEmit` | **0 errors** | Exit code `0` |
| ESLint (Modified Files) | `npx.cmd eslint src/lib/ats-engine-v2/parsing/documentParser.ts src/lib/ats-engine-v2/extraction/resumeExtractor.ts src/lib/builder/builderSchemaV2.ts src/test/atsEngineV4P4D2.test.ts` | **0 errors, 0 warnings** | Ran after final `const rolePart` edit |
| Production Build | `npm.cmd run build` | **Succeeded** | Built `dist/` in `1m 10s` |
