# Real-World Import Benchmark Results (P4A)

Evaluated locally across all `117` authorized real PDFs in `../ResumeShot_Private_Dataset/original_documents/` (raw artifact: `artifacts/p4a_real_world_benchmark.json`, zero PII):

| Metric | P3F Baseline | P3F Opt | P4A Optimized | Net Change (vs Baseline) |
|---|---:|---:|---:|---:|
| Zero Education Entries | 38 | 31 | **5** | `-33` (`-86.8%`) |
| Over-Extracted Education (`>= 10` entries) | 11 (`max 23`) | 11 | **0 (`max 9`)** | `-11` (`-100%`) |
| Zero Work/Intern Entries | 13 | 12 | **4** | `-9` (`-69.2%`) |
| `MISSING_CORE_SECTIONS` Flags | 42 | 36 | **7** | `-35` (`-83.3%`) |
| `COMPLEX_TABLES_DETECTED` Flags | 107 | 107 | **52** (`55` `TABLE_PARSED_CLEANLY`) | `-55` false table risks |
| Avg ATS Readiness Score | 87.52 | 88.06 | **89.99** | `+2.47` |
