# AI Writing Architecture & Integration (P3C)

## 1. Unified AI Writing Intelligence Service ([writingIntelligenceService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/writing/writingIntelligenceService.ts))
- Single shared entry point `runUnifiedWritingAssistant` supporting:
  - `bullet_writer` (Action+Task, STAR/XYZ styles, concise/technical/business/entry/senior)
  - `achievement_discovery` (focused discovery questions + `user-provided` provenance)
  - `summary_generator` (9 career personas: undergraduate, MBA, fresh graduate, intern, experienced, career switcher, manager, senior specialist, executive)
  - `tone_style_editor` (concise, formal, action-oriented, clearer, recruiter-friendly)
  - `grammar_clarity` (grammar, punctuation, tense, preserving GST/TDS/Ind AS/IFRS/US GAAP/DCF/WACC/CAPM/INR Lakhs & Crores)
  - `project_internship_writer` (explicitly preserves project/internship classification)
- Every generated suggestion passes through `verifyTailoringSuggestion` (claim-level decomposition + violation detection) before UI rendering.

## 2. Workspace, ATS Dashboard & Resume Builder Integration
- **Workspace ([WritingAssistantWorkspaceV2.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/WritingAssistantWorkspaceV2.tsx))**: Task/style/persona controls, discovery questions, claim-level verification breakdown, Original vs Revised diff, Accept/Reject/Edit/Copy/Undo/Regenerate, and `Apply` callback.
- **ATS Dashboard ([WritingQualityPanel.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/WritingQualityPanel.tsx))**: `"Open in AI Writing Assistant"` button on every flagged bullet pre-fills the studio and applies verified edits to the working copy.
- **Resume Builder ([ResumeBuilder.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/tools/ResumeBuilder.tsx))**: Contextual `"AI Writer"` modal updates summary or experience bullets only upon explicit `Accept`; all 29 templates preserved.
- **Mobile Layout Fix ([RecommendationsAndComparePanel.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/RecommendationsAndComparePanel.tsx))**: Stacks action buttons below recommendation text (`flex-col sm:flex-row`) at 360px/390px viewports.
