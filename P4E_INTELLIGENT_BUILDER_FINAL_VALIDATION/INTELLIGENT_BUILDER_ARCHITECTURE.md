# P4E — Intelligent Builder Architecture

## Integrated Pipeline
`CanonicalResumeDocumentV2` → `CandidateEvidenceGraph` → `AtsEngineV2` (`runLocalAtsV2Preview`) → `runUnifiedWritingAssistant` / `verifyTailoringSuggestion` → `IntelligentAssistantPanel` → User Acceptance (revision-checked) → `ResumeBuilder` state + `reconcileLegacyResumeIntoCanonicalV2` → `buildPaginatedDocumentLayout` / `nativePdfExporter` / `docxExport`.

## Components Added
- `src/lib/builder/intelligentBuilderService.ts`: `computeResumeCompletion`, `generateSmartAssistantReport`, `runPreExportChecklist`, `compareCanonicalVersions`, `verifyEditedTextAgainstResume`, `buildCrossToolResumeSnapshot`.
- `src/components/builder/IntelligentAssistantPanel.tsx`: Collapsible 4-tab drawer (`Assistant`, `AI Writer`, `ATS & JD`, `Versions`) for desktop (`1440px`) and full-width mobile sheet (`360px`/`390px`), keeping horizontal preview space clear when collapsed.
