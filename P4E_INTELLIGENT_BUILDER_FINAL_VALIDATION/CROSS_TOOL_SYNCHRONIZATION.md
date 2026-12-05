# P4E — Cross-Tool Synchronization

- `ResumeBuilder.tsx` publishes `rs-active-version-meta` via `buildCrossToolResumeSnapshot(canonicalDocRef.current, versionName, targetJd)` containing `documentId`, `resumeVersionId`, `versionName`, `contentHash`, `templateId`, `targetJd`, `legacyData`, and `canonicalDoc`.
- Existing deterministic ATS consistency across Unified Service, Skill Gap, Keyword Mapping, Compare, and Recruiter Summary remains verified in `atsEngineV2P2D.test.tsx` (`5/5` passed) and `atsConsistencyComprehensive.test.ts` (`9/9` passed).
