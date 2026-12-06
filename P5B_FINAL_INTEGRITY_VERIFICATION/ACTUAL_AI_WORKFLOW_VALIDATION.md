# Actual AI Workflow Validation — P5B Final Integrity Verification

**Artifacts & Screenshots**:
- [ai_writer_proposal.png](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_FINAL_INTEGRITY_VERIFICATION/screenshots/ai_writer_proposal.png)
- [ai_writer_unsupported_blocked.png](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_FINAL_INTEGRITY_VERIFICATION/screenshots/ai_writer_unsupported_blocked.png)
- [field_level_comparison.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_FINAL_INTEGRITY_VERIFICATION/artifacts/field_level_comparison.json)
- [live_gemini_writing_probe.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_FINAL_INTEGRITY_VERIFICATION/artifacts/live_gemini_writing_probe.json)

## 1. Execution Mode Distinction

- **Browser UI (`IntelligentAssistantPanel.tsx` -> `runUnifiedWritingAssistant`)**: Ran in **Deterministic** mode (`aiUsed: false`, `source: "deterministic"`).
  - **Missing Browser-to-Backend Connection**: [IntelligentAssistantPanel.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/builder/IntelligentAssistantPanel.tsx) invokes `runUnifiedWritingAssistant(...)` without passing an `aiAdapter`, and no browser-to-Supabase Edge Function writing endpoint is wired into `IntelligentAssistantPanel.tsx`. Private `GEMINI_API_KEY` is never exposed to the browser.
  - **UI Mislabeling Defect Fixed**: `IntelligentAssistantPanel.tsx` previously displayed `"AI"` whenever `aiFallbackUsed` was `false`, even when `aiUsed` was `false`. Fixed to display `"Live AI (<model>)"`, `"Deterministic Fallback"`, or `"Deterministic"`.
  - **Edited-Claim Bypass Fixed**: `Revalidate Edit` failures (`"Requires confirmation..."`) previously left `Accept` enabled. Fixed `canAccept = isSupported && !editRequiresConfirmation` so unverified edited claims disable `Accept`.
- **Direct Server-Side Gemini API Probe (`live_gemini_writing_probe.json`)**: Executed 1 live call to `gemini-3.5-flash-lite` using `.env.local` `GEMINI_API_KEY`:
  - `status: 200`, `latencyMs: 1524`, `inputTokens: 86`, `outputTokens: 74`.
  - Input: `"Helped prepare monthly FP&A variance reports in MS Excel and SQL, reducing close cycle time by 18%."`
  - Proposed: `"Prepared monthly FP&A variance reports using MS Excel and SQL, reducing the close cycle time by 18%."`

## 2. Actual Browser UI Workflow Verified (Playwright)

1. Opened User A's recovered resume (`Aarav Mehta`).
2. Clicked `Experience` -> `Improve Bullet with AI` on Deloitte Bullet 1 (`inlineWritingTarget` wired in [ResumeBuilder.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/tools/ResumeBuilder.tsx#L2828-L2848)).
3. Clicked `Generate Evidence-Verified Suggestion`.
4. Verified Original text, Proposed text (`"Assisted in preparing monthly FP&A variance reports in Microsoft Excel and SQL, reducing close cycle time by 18%."`), supporting candidate evidence, and `Deterministic` badge (`ai_writer_proposal.png`).
5. Edited proposal to `"Managed a 12-person global treasury team and saved $99M across 14 countries."` and clicked `Revalidate Edit`: verified `Requires confirmation` and **`Accept` disabled** (`unsupportedBlockedInUi: true`, `ai_writer_unsupported_blocked.png`).
6. Restored supported proposal, clicked `Accept`, verified canonical bullet updated (`acceptedChangedBullet: true`).
7. Clicked `Undo (Ctrl+Z)`: verified original bullet restored (`undoRestoredOriginal: true`).
8. Clicked `Redo (Ctrl+Shift+Z)`: verified accepted improvement reapplied (`redoReappliedImprovement: true`).
