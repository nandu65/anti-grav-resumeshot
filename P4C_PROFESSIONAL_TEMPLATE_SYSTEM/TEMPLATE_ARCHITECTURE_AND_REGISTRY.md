# Template Architecture and Registry

- **Registry File:** `src/lib/templates/templateRegistryV2.ts` (exported artifact: `artifacts/template_registry_v2.json`)
- **Shared Primitives:** `src/lib/templates/templatePrimitives.tsx` (`safeStr`, `formatDateRange`, `joinNonEmpty`, `isSectionHidden`, `SectionHeadingPrimitive`, `BulletListPrimitive`, `AcademicTablePrimitive`, `CustomSectionsPrimitive`)
- **Total Templates:** `35` (all `29` original IDs preserved + `6` new P4C templates)
- **Honest ATS Metadata:** Each entry includes `structuralAtsAssessment` (`singleColumn`, `standardHeadings`, `nativeSelectableText`, `simpleReadingOrder`, `usesTables`, `hasOptionalPhoto`, `summary`) without fabricated ATS pass percentages.
