# Automated Test Results — P5B Final Integrity Verification

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Full Vitest Suite | `npm.cmd test -- --run --maxWorkers=1` | `0` | **32 test files passed, 158 tests passed, 0 failed** |
| Deno Edge Function Tests | `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts supabase/functions/_shared/aiClient.test.ts` | `0` | **11 passed, 0 failed** (`6` ATS V2 + `5` `aiClient`) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| ESLint (P5B modified files) | `npx.cmd eslint src/lib/builder/userScopedStorage.ts src/hooks/useAuth.ts src/components/Navbar.tsx src/components/builder/IntelligentAssistantPanel.tsx src/test/p5bAiReliabilityAndStorage.test.ts src/lib/ats-engine-v2/writing/writingIntelligenceService.ts` | `0` | **0 errors, 0 warnings** |
| Production Build | `npm.cmd run build` | `0` | Built `dist/` cleanly in `23.11s` |
| Bundle Secret Scan | `Get-ChildItem -Path dist/assets -Filter *.js \| Select-String -Pattern "AIzaSy\|GEMINI_API_KEY\|LOVABLE_API_KEY\|SUPABASE_SERVICE_ROLE"` | `0` | **0 matches** |
| Playwright Full Recovery + Isolation + AI Workflow | `verify_p5b_final_integrity.mjs` (`authMode: "playwright_intercepted_session"`) | `0` | `contentAndIdHashMatch: true`, `versionsExactHashMatch: true`, `userBSeesUserAData: false`, `acceptedChangedBullet: true`, `unsupportedBlockedInUi: true`, `undoRestoredOriginal: true`, `redoReappliedImprovement: true`, `consoleErrorCount: 0` |
| Live Server-Side Gemini Writing Probe | `live_gemini_writing_probe.mjs` (`gemini-3.5-flash-lite`) | `0` | `200 OK`, `1524ms`, `86` input / `74` output tokens |
