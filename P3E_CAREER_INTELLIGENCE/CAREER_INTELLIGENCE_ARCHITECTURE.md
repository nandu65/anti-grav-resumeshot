# Career Intelligence Architecture (P3E)

## 1. Occupational Knowledge Representation
- Implemented in [occupationalKnowledge.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/career/occupationalKnowledge.ts) (`OCCUPATIONAL_KNOWLEDGE_VERSION: "p3e-occ-v1.0.0"`), aligned conceptually with ESCO (CC-BY 4.0), O*NET (CC-BY 4.0), and Indian NCS without requiring a paid graph/vector database.
- Covers 20+ roles across Finance, Accounting, Banking, IB, Consulting, Data Analytics, Marketing, Sales, HR, Operations/Supply Chain, Technology, Product, Healthcare, Legal, and Design, distinguishing Indian regulatory/statutory norms (`Ind AS`, `CA`, `LL.B.`, `NABH/CDSCO`) from international equivalents (`US GAAP`, `IFRS`, `CPA`).

## 2. Candidate Career Profile, Adjacency & Regulated Role Guards
- `buildCandidateCareerProfile` strictly separates verified resume evidence from user-provided preferences (`CareerPreferences`) and `unknownInformation`, never inferring protected attributes.
- `evaluateOccupationFit` uses directional skill relationships from `classifySkillRelationship` (`Tally ERP` -> `SAP FICO` is `competing_tool`, not equivalent; `Excel` does not establish `Python`) and enforces mandatory qualification checks so regulated roles (`Statutory Auditor`, `Corporate Legal Associate`, `Clinical Quality Coordinator`) never rank as `directly_aligned` when mandatory credentials are absent.
- Evidence coverage is explicitly labelled as documented skill coverage, never a hiring probability or live vacancy indicator.

## 3. P3F Real Resume Evaluation Pipeline Readiness
- [p3fDatasetPipeline.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/career/p3fDatasetPipeline.ts) prepares local evaluation ingestion with PII redaction (`redactPiiForAi`), content-hash deduplication, deterministic `dev`/`validation`/`held_out_eval` splitting, deletion, and strict separation from model training.
