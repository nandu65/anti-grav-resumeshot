# P4E — ATS & Job Tailoring Integration

- **Unified Authoritative Engine:** `ResumeBuilder.tsx` invokes `runLocalAtsV2Preview` (same deterministic `AtsEngineV2` core used by the scanner and dashboard, consuming `0` paid scan credits).
- **Revision Tracking & Stale Detection:** Each scan captures `atsRevision = canonicalRevisionRef.current`. Out-of-order async results are discarded (`reqRevision === canonicalRevisionRef.current`), and subsequent edits mark the displayed score stale (`atsRevision !== canonicalRevision`).
- **Target JD & Tailoring:** `IntelligentAssistantPanel` provides sanitized Target JD input and links directly to `TailorDiffPreviewModal` / `TailoringWorkspaceV2`.
