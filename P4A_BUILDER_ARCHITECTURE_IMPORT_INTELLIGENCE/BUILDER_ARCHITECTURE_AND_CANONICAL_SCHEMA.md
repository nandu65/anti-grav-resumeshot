# Builder Architecture & Canonical Schema (P4A)

- Implemented in `src/lib/builder/builderSchemaV2.ts` (`BUILDER_SCHEMA_V2_VERSION: "2.0.0"`).
- **Strict Separation**: `content` (personal, summary, experience, internships, education, skills, projects, certifications, licenses, achievements, leadership, volunteering, languages, customSections), `presentation` (`templateId`, `sectionOrder`, `hiddenSections`, `fontFamily`, `pageSize`), `importMetadata`, and `unknownPreservedFields`.
- **Stable Identifiers**: `makeStableId(prefix, seed)` assigns deterministic stable IDs across sections, entries, bullets, and skills without relying on array indexes.
