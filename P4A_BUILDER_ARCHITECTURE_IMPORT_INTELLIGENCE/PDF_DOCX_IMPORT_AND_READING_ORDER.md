# PDF/DOCX Import & Reading Order (P4A)

- **PDF Full-Width Header + Multi-Column** (`src/lib/ats-engine-v2/parsing/documentParser.ts`): `reconstructPageText` detects full-width top header bands spanning `gutterX` and emits header text before left/right column streams.
- **DOCX Header Extraction**: Safely inspects `word/header*.xml` via `JSZip` (with path-traversal guards) so candidate contact details inside DOCX headers are preserved without duplicating repeated headers.
- **Signature Validation**: `validateImportSignature` verifies `%PDF-` and `PK\x03\x04` signatures and enforces a 15MB cap.
