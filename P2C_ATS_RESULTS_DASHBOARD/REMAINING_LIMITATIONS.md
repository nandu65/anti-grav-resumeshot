# Remaining Limitations (P2C)

1. **Historical V2 Full Payload Rehydration**:
   - `20261130190000_ats_engine_v2_versioning.sql` stores `engine_version` and `v2_scores` summary JSONB on `optimizations`. Reopening a historical V2 record in [Results.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/Results.tsx) displays the V2 trigger/report via `invokeAtsScoreV2` (hitting the server-side user-isolated cache when identical) unless the full `AtsEngineV2Result` JSON is also persisted in a dedicated column in a future migration.
2. **OCR for Scanned Image-Only PDFs**:
   - Image-only PDFs are reliably detected and surfaced with guidance in `DocumentDiagnosticsPanel`, and `jobCompatibility` is shown as `Unavailable` (`null`). Client/server OCR remains intentionally out of scope.
3. **Live Remote Supabase Edge Function Deployment**:
   - Production deployment and enabling the `ats_engine_v2` feature flag remain disabled per P2C scope boundaries (`Do not deploy to production`).
