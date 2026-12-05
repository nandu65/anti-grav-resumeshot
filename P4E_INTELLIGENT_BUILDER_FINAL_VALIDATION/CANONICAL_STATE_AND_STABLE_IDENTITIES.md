# P4E — Canonical State & Stable Identities

## Authoritative Architecture
`CanonicalResumeDocumentV2` (`canonicalDocRef` in `src/pages/tools/ResumeBuilder.tsx`) is maintained as the authoritative document state. Edits to `ResumeData` reconcile into `canonicalDocRef.current` via `reconcileLegacyResumeIntoCanonicalV2` (`src/lib/builder/builderSchemaV2.ts`) instead of re-running `migrateLegacyResumeToV2`.

## Verified Identity Preservation
- **Unit Test (`atsEngineV4P4E.test.tsx`):** Verified `documentId` (`doc_p4e_master_1`), `resumeVersionId` (`ver_p4e_master_1`), `internships[0].id` (`exp_intern_1`), `bullets[0].id` (`bul_intern_1`), `projects[0].id` (`prj_1`), `education[].id` (`edu_1`–`edu_4`), `customSections[0].id` (`csec_por`), and `presentation.sectionOrder` survive edits and template switching (`artifacts/stable_identity_comparison.json`).
- **Browser Reload (`verify_p4e_workflows.mjs`):** Reloading `/builder` preserved `idsPreservedAfterReload: true` (`samples/reloaded_canonical_v2.json`).
