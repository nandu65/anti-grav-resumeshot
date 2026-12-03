# Advanced Editor and Section Management

## Section & Entry Operations
- Implemented immutable section reordering (`moveSectionById`), visibility toggling (`toggleSectionVisibilityV2`), and custom section creation (`addCustomSectionV2`) in `src/lib/builder/editorStateV2.ts`.
- Added entry-level operations for Experience (add, update, delete, reorder, move across sections) and Education (add, update), plus bullet-level split/merge/reorder.

## Import Resolution Controls
- `src/components/ats-v2/ImportReviewModalV2.tsx` provides explicit resolution inputs for Candidate Full Name (`import-resolve-name`) and Job Title (`import-resolve-title`) prior to applying staged imports via `handleApplyStagedImport` in `ResumeBuilder.tsx`.
- Verified in Playwright: `reviewVisible: true`, `extractedName: "Aarav Mehta"`.
