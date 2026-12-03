# State Management & Backward Compatibility (P4A)

- `migrateLegacyResumeToV2` idempotently upgrades legacy `ResumeData` while preserving custom sections and unknown top-level keys (`unknownPreservedFields`).
- `ResumeBuilder.tsx` persists both `rs-current-resume` and `rs-current-resume-v2` in `localStorage` and stages uploads in `ImportReviewModalV2` before committing to editor state.
