# Engine 1.0 vs Engine 2.0 Comparison

| Dimension | Engine 1.0 (`src/lib/atsScore.ts`) | Engine 2.0 (`src/lib/ats-engine-v2/`) |
| :--- | :--- | :--- |
| **Scoring Model** | Single 100-pt composite (`ats_score`) + `recruiter_score` | Three independent scores: **Job Compatibility (A)**, **ATS Readiness (B)**, **Recruiter Quality (C)** |
| **General Audit (No JD)** | Not supported (requires JD) | Supported (`analysisMode: "general_audit"`, omits Score A) |
| **Skill Matching** | `jd.toLowerCase().includes(s)` on 48 hardcoded tech hints | Multi-industry taxonomy (17+ industries), bounded regex, short-token disambiguation (`C`, `R`, `Go`), acronym/synonym expansion, lemmatization |
| **False-Positive Guards** | None (`Java` matches `JavaScript`, `"interested in Python"` counts as match) | Negation/aspirational filter, related-vs-equivalent separation, skill-stuffing detection (`mentioned_without_evidence`) |
| **Document Diagnostics** | Regex count of 5 section names on plain text | PDF.js coordinate column gutter analysis, CID glyph detection, image-only PDF rejection, DOCX HTML table detection, date format consistency |
| **Experience & Tenure** | Naive `(\d+)\+? years?` regex | Date interval normalization, overlapping job deduplication, internship classification, title inflation check, education equivalence |
| **JD Intelligence** | Top 30 unigrams + 10 bigrams | Mandatory vs preferred split, logical `OR` alternatives (`CA or MBA Finance`), certs, licenses, eligibility |
| **Writing & Currencies** | USD `$` + generic digits only | International currencies (`₹`, `INR`, `Rs.`, `Lakhs`, `Crores`, `$`, `€`, `£`) + qualitative outcome recognition |
