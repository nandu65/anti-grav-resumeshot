# Verified Open-Source Dependencies & Algorithmic References

| Dependency / Reference | Version / Source | License | Usage in ATS Engine 2.0 | Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| `pdfjs-dist` | `5.6.205` (installed) | Apache 2.0 | `src/lib/ats-engine-v2/parsing/documentParser.ts` — coordinate-based PDF text extraction & column gutter analysis (`legacy` build in Node/jsdom) | Verified in Vitest with synthetic PDF buffer |
| `mammoth` | `1.12.0` (installed) | BSD-2-Clause | `src/lib/ats-engine-v2/parsing/documentParser.ts` — DOCX raw text + HTML `<table>` detection | Verified in Vitest with synthetic DOCX buffer |
| `zod` | `3.25.76` (installed) | MIT | `src/lib/ats-engine-v2/types/*.ts` — strict runtime validation of Canonical Resume, JD, and Engine Result | Verified in Vitest (`CanonicalResumeSchema`, `AtsEngineV2ResultSchema`) |
| `srbhr/Resume-Matcher` | Reference pattern | Apache 2.0 | Bounded regex pattern (`(?<![\w+#]|\w\.){term}(?![\w+#]|\.\w)`) refined to allow sentence-ending periods; CID glyph regex `/\(cid:\d+\)/g` | Inspected & adapted in `skillNormalizer.ts` and `documentDiagnostics.ts` |
| `AmruthPillai/Reactive-Resume` | Reference pattern | MIT | Strict Zod schema design & separation of structured builder JSON from visual rendering | Inspected & adapted in `types/canonical.ts` |
| `ESCO` / `O*NET` | Taxonomy concepts | EU Open / Public Domain | Multi-industry skill hierarchy & related-vs-equivalent separation in `skills/taxonomy.ts` | Curated subset implemented for 17+ domains |
