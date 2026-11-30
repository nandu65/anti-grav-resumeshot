# Cross-Tool Integration & Consistency Report (P2D)

All tools consume the single unified interface in [atsService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/atsService.ts) (wrapping `src/lib/ats-engine-v2/`) with zero duplicated scoring logic:

- **Landing Page Scanner (`TryNow.tsx`)**: Keeps V1 `ats-score` untouched and displays anonymous-safe local V2 3-score preview (`0` backend credits, no authenticated endpoint exposure).
- **Dashboard (`Dashboard.tsx`)**: Preserves V1 `analyze-resume` tailoring and enables `Run ATS Engine 2.0` / `General Audit (v2.0)` when `ats_engine_v2` flag is enabled.
- **Results (`Results.tsx`)**: Rehydrates persisted `v2_result` snapshots directly from `optimizations` (`0` credits); preserves V1 historical rows cleanly.
- **Skill Gap Analysis (`SkillGapTool.tsx`)**: Uses `groupV2SkillGaps` so equivalent skills (`FP&A`, `MS Excel`) are never flagged as training gaps.
- **Keyword Density & Mapping (`KeywordDensityTool.tsx`)**: Uses `buildV2KeywordMapping` keeping literal occurrence counts strictly separate from semantic classification.
- **ATS Compare (`AtsCompareTool.tsx`) & Diff (`DiffTool.tsx`)**: Uses `compareResumeVersionsV2` to compare competing versions under identical JD, Engine v2.0.0, and Config v2.0.0.
- **Resume Builder (`ResumeBuilder.tsx`)**: Adds lightweight on-demand `ATS 2.0 Check` modal on structured `builderData` (`0` scan credits, `0` auto-mutation, preserves all 29 templates).
- **Recruiter View (`RecruiterViewTool.tsx`)**: Enhances 6-second F-pattern skim with `buildV2RecruiterSummary` (career level, verified tenure, concerns, presentation clarity).
