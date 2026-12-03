# Dataset Inventory & Privacy Report (P3F)

## 1. Authorized Evaluation Scope & Privacy Controls
- **Source**: 117 owner-provided public Google Drive links stored strictly outside Git in `../ResumeShot_Private_Dataset/private_identity_mapping/source_index.csv`.
- **Exclusions**: `.gitignore` excludes `ResumeShot_Private_Dataset/`, `*.xlsx`, `*.xls`, and `private_identity_mapping/`.
- **Anonymization**: Candidate names, emails, phones, profile URLs, and government IDs are stripped via `redactPiiForAi` into `anonymized_documents/RES_0001.txt`..`RES_0117.txt`. Zero raw resumes were sent to external AI providers.

## 2. Dataset Inventory (`dataset_inventory.json`)
- **Total rows / Unique Drive IDs**: `117` / `117` (`0` duplicates, `0` invalid links)
- **Downloaded**: `117` PDFs (`0` failed, `0` DOCX/DOC/TXT)
- **Readable**: `117` (`0` image-only, `0` CID-corrupted, avg `1.26` pages, avg `443.8` words)
- **Exact / Near-duplicates**: `0` / `0`
- **Stratified Splits (seed `20261203`)**: `72` development (`~61.5%`), `23` validation (`~19.7%`), `22` held-out test (`~18.8%`).
- **Sampling Limitation**: Predominantly Indian MBA/Finance campus placement PDFs (`94` finance, `15` HR, `6` consulting, `1` data science, `1` sales).
