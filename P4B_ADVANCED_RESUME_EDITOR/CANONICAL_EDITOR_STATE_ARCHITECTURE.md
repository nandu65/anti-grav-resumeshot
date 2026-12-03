# Canonical Editor State Architecture

## Authoritative Persistence & Identity
- `rs-current-resume-v2` in `localStorage` is now the authoritative canonical document store in `src/pages/tools/ResumeBuilder.tsx`.
- `makeStableId` in `src/lib/builder/builderSchemaV2.ts` appends a monotonic counter suffix so entries with identical initial text maintain distinct, collision-free IDs.

## Immutable State Operations (`src/lib/builder/editorStateV2.ts`)
- **Sections:** `moveSectionById`, `toggleSectionVisibilityV2`, `addCustomSectionV2`
- **Templates:** `switchTemplateV2` (preserves all canonical sections, custom sections, and entry IDs across template switches)
- **Experience & Education:** `addExperienceEntryV2`, `updateExperienceEntryV2`, `deleteExperienceEntryV2`, `reorderExperienceEntryV2`, `moveExperienceBetweenSectionsV2`, `addEducationEntryV2`, `updateEducationEntryV2`
- **Bullets & Sanitization:** `addBulletV2`, `updateBulletV2`, `reorderBulletV2`, `splitBulletV2`, `mergeBulletsV2`, `sanitizeRichTextHtml`
