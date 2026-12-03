# Education Table & Section Extraction Report (P4A)

- **Compact Heading Alias Normalization** (`src/lib/ats-engine-v2/extraction/resumeExtractor.ts`): Handles partially spaced PDF headings (`ed uca t ion`, `p ro jec ts`, `internsh ip`, `certificatio ns & t raining`) and expands aliases (`educational qualification(s)`, `work experience & internships`, `skills and competencies`).
- **Education Table Row Grouping**: Skips table headers (`Qualification | Institution | Year | Score`) and merges continuation lines (boards, CGPA/%, institutions, years) onto the active `EducationEntry` instead of spawning 20+ entries.
- **Indian Academic & Qualification Precision**: Recognizes `SSLC`, `SSC`, `HSC`, `PUC`, `Class X`, `Class XII`, `CA Foundation`, `CA Intermediate`, `CA Final`, and distinguishes `pursuing` from `completed`.
