# Remaining Limitations & Next Steps

1. **Client/Edge Parity for Full PDF/DOCX Parsing in Deno**:
   - The full TypeScript ATS Engine 2.0 (`src/lib/ats-engine-v2/`) runs natively in the Vite/React browser client and Node.js test environments. `supabase/functions/ats-score-v2/index.ts` currently enforces auth/quotas and returns v1 baseline metadata; sharing the pure-TS core modules (minus browser-only `pdfjs-dist`/`mammoth`) into `supabase/functions/_shared/` is recommended during P2C rollout.
2. **OCR for Scanned Image-Only PDFs**:
   - Image-only PDFs are reliably detected and flagged (`IMAGE_ONLY_PDF`), and Score A is safely withheld rather than fabricated. OCR (e.g., Tesseract or Vision API) is intentionally out of scope for P2B.
3. **Curated Taxonomy Scope**:
   - `skills/taxonomy.ts` covers 45+ high-frequency cross-industry canonical skills and aliases across 17+ domains. Expanding with full ESCO/O*NET JSON lookups can be added incrementally without changing the matching engine API.
4. **Production Rollout**:
   - The `ats_engine_v2` feature flag is seeded as `enabled = false` (`rollout_percent = 0`) and has NOT been deployed to production, per P2B scope boundaries.
