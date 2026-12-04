# Round-Trip Import/Export Benchmark

- **Artifact:** `artifacts/round_trip_benchmark.json`
- **Source Profile:** `Aarav Mehta` (`aarav.synth@example.com`, 4 education rows, 1 internship) exported via `indian-mba-placement`.
- **PDF Round-Trip:** Extracted 1 page; reimported `name: "Aarav Mehta"`, `email: "aarav.synth@example.com"`, `educationCount: 5` (includes table header row), `experienceCount: 0`.
- **DOCX Round-Trip:** Extracted 1 table; reimported `name: "Aarav Mehta"`, `email: "aarav.synth@example.com"`, `educationCount: 5`, `experienceCount: 0`.
- **Finding:** `Summer Internships & Work Experience` combined heading in `indian-mba-placement` was not matched into `workExperience` by the current heuristic extractor; candidate identity, contact, and academic rows survived.
