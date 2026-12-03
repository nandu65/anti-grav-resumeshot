# Import Review & Content Preservation (P4A)

- Implemented `runUnifiedDocumentImport` and `applyImportToBuilderDocument` (`src/lib/ats-engine-v2/import/importReconciliation.ts`) + `ImportReviewModalV2.tsx`.
- Every source line is reconciled into `imported_standard`, `imported_custom`, `unassigned_preserved`, or `excluded_with_reason`.
- Supports `create_new`, `merge_selected`, `replace_confirmed`, and `review_only` (cancel without modifying the working resume), plus duplicate & ambiguous-field warnings.
