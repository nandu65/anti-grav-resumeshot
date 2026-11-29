# Open-Source ATS & Resume Architecture Analysis

**Investigated Repositories:**
1. `srbhr/Resume-Matcher` (Python / FastAPI / Spacy / Qdrant)
2. `AmruthPillai/Reactive-Resume` (TypeScript / NestJS / React / Prisma / Puppeteer)
3. `OpenResume` (Next.js / pdfjs-dist / pdf-lib)

**Date of Investigation:** November 29, 2026  
**Auditor:** Senior Software Investigation Engineer & NLP Researcher  
**Classification:** **Category A: Verified from Source Code**

---

## 1. Executive Summary

A deep technical inspection of leading open-source recruitment engineering repositories was conducted to extract production-proven patterns for resume parsing, deterministic ATS evaluation, semantic vector matching, and document generation. 

The two primary systems analyzed—`Resume-Matcher` and `Reactive-Resume`—represent the two complementary pillars of modern recruitment engineering:
1. **Resume-Matcher:** Best-in-class algorithmic ATS scoring, strict word-boundary token matching, date format consistency analysis, and layout parseability diagnostics.
2. **Reactive-Resume:** Best-in-class multi-column schema modeling, headless document compilation, and page-fit boundary simulation.

---

## 2. In-Depth Analysis: Resume-Matcher (`srbhr/Resume-Matcher`)

### 2.1 System Architecture
- **Framework:** Python 3.11+ / FastAPI microservices.
- **Data Stores:** PostgreSQL for user session data; Qdrant vector database for sentence embeddings.
- **NLP Stack:** Spacy (`en_core_web_sm`), KeyBERT, Sentence-Transformers (`all-MiniLM-L6-v2`), PyMuPDF (`fitz`).

```mermaid
flowchart TD
    Doc[PDF/DOCX Resume] --> Extract[ats_parse.extract PyMuPDF]
    Extract --> Checks[Parseability Checks: glyphs, columns, text layer]
    Extract --> Sections[Heading Classification & Tokenization]
    JD[Job Description] --> JDExtract[Job Terms & Skills Extraction]
    
    Sections --> ScoringEngine[services/ats.py]
    JDExtract --> ScoringEngine
    
    ScoringEngine --> KW[Keyword Match 40%]
    ScoringEngine --> SK[Skills Coverage 20%]
    ScoringEngine --> TM[Title Match 15%]
    ScoringEngine --> SC[Section Completeness 15%]
    ScoringEngine --> DC[Date Consistency 10%]
    
    KW & SK & TM & SC & DC --> Total[Overall Composite ATS Score]
```

### 2.2 Core ATS Scoring Engine (`app/services/ats.py`)

Resume-Matcher's scoring philosophy is 100% deterministic (zero LLM variance) and models how enterprise ATS parsers (Taleo, Greenhouse, Workday) process resumes:

```python
WEIGHTS: dict[str, float] = {
    "keyword_match": 0.40,         # Core JD unigram/bigram match
    "skills_coverage": 0.20,       # Required & preferred skills overlap
    "title_match": 0.15,           # Exact target job title in headline/summary
    "section_completeness": 0.15,  # Essential sections present
    "date_consistency": 0.10,      # Consistent date formatting across jobs
}
```

#### A. Title Match Precision
Recruiters search ATS databases using literal title filters. Resume-Matcher grades title placement as follows:
- **100.0 pts:** Exact target job title in the resume headline.
- **75.0 pts:** Exact job title located in the professional summary.
- **Up to 50.0 pts:** Token overlap between job title words (excluding stopwords like *of, and, the*).

#### B. Date Format Consistency (Critical ATS Signal)
Enterprise ATS parsers miscalculate total work experience when date formats are mixed (e.g. `May 2021` mixed with `04/2019` or `2017`). Resume-Matcher scans all dates via regex and scores the percentage adhering to the dominant pattern:
- Recognizes ISO (`2021-04`), Numeric (`04/2021`), Month-Year (`May 2021`), Short-Year (`May '21`), and Year-only (`2021`).
- Penalizes resumes with mixed formats, warning candidates that ATS parsers will misread their career tenure.

#### C. Word Boundary Regex (`app/services/text_match.py`)
To prevent false-positive substring matches (e.g. `'java'` matching `'javascript'`, `'c'` matching `'css'`, or `'python'` matching `'pythonic'`), Resume-Matcher implements non-word boundary matching with CJK Unicode character support:
```python
def keyword_in_text(keyword: str, text: str) -> bool:
    normalized_keyword = keyword.strip().lower()
    if not normalized_keyword:
        return False
    normalized_text = text.lower()
    escaped = re.escape(normalized_keyword)
    pattern = rf"(?:(?<!\w)|(?<={_CJK_CHAR_CLASS})){escaped}(?:(?!\w)|(?={_CJK_CHAR_CLASS}))"
    return bool(re.search(pattern, normalized_text))
```

### 2.3 Document Parseability & Diagnostic Checks (`app/services/ats_parse/checks.py`)
Resume-Matcher executes 7 deterministic checks on uploaded documents:
1. `text_layer`: Confirms document contains >= 50 selectable characters; flags raster image scans.
2. `garbled_glyphs`: Scans for `\(cid:\d+\)||[-]` to catch font encoding corruption and missing ToUnicode tables.
3. `text_coverage`: Identifies sparse pages where embedded images lack searchable text.
4. `multi_column` & `has_columns`: Analyzes vertical gutters. Warns that two-column resumes risk cross-column text interleaving in older ATS platforms.
5. `tables`: Detects complex nested tables in DOCX/PDF that break horizontal reading order.
6. `contact_info`: Verifies email and phone formatting.
7. `section_headings`: Validates localized headings against standard synonyms in 6 languages (EN, ES, FR, PT, JA, KO).

---

## 3. In-Depth Analysis: Reactive-Resume (`AmruthPillai/Reactive-Resume`)

### 3.1 System Architecture
- **Framework:** Turborepo monorepo: NestJS backend (`apps/server`) + React/Vite frontend (`apps/web`).
- **Data & Auth:** PostgreSQL with Prisma ORM; Redis for caching; MinIO/S3 for document storage.
- **PDF Generation Engine:** Headless Puppeteer browser cluster compiling HTML/CSS to pixel-perfect A4 PDF, plus client-side PDF.js previewing.

```mermaid
flowchart LR
    Schema[@reactive-resume/schema Zod Definitions] --> Web[apps/web React Client]
    Schema --> Server[apps/server NestJS Backend]
    
    Web --> LocalStorage[Zustand Local State]
    Web --> ApiClient[GraphQL / REST API]
    ApiClient --> Server
    Server --> Prisma[PostgreSQL / Prisma]
    
    Server --> Puppeteer[Headless Chrome PDF Engine]
    Puppeteer --> MinIO[S3 / MinIO Storage]
    MinIO --> Download[PDF / DOCX Download]
```

### 3.2 Key Technical Takeaways for ResumeShot

#### A. Document Schema Decoupling
Reactive-Resume strictly separates content from presentation:
- **Resume Content:** Strongly typed Zod schema representing name, basics, experience, education, skills, projects, and custom sections.
- **Presentation Metadata:** Page dimensions (A4: 595x842pt), margins, typography, and section order are stored as metadata.
- **Benefit:** Switching templates never alters or loses user content.

#### B. Page-Fit Boundary Simulation (`proposal-page-fit.ts`)
Before applying AI-generated suggestions or font adjustments, Reactive-Resume measures content dimensions in an isolated, headless measurement DOM:
```typescript
const result = await measureProposalPageFit(data, [proposal], async (candidate) => {
    return {
        pages: [{ width: 595, height: 842, contentBounds: { top: 10, bottom } }],
        nodes: [{ kind: "section", sectionId: "summary", height: bottom - 10 }]
    };
});
// Validates whether the proposed changes push page count from 1 to 2 BEFORE applying
```

#### C. Verification with PDF.js (`ats-extraction.integration.test.tsx`)
Reactive-Resume uses Mozilla's `pdfjs-dist` in automated integration tests to parse generated PDF files and assert that text, dates, and sections remain 100% extractable.

---

## 4. Reusable Architectural Patterns for ResumeShot ATS Engine 2.0

| Feature | ResumeShot Legacy Implementation | Open-Source Proven Pattern (Resume-Matcher & Reactive-Resume) | Action for ATS Engine 2.0 |
| :--- | :--- | :--- | :--- |
| **Keyword Matching** | Simple token set / substring check | Bounded regex matching (`(?<!\w)term(?!\w)`) with CJK boundary support | Adopt bounded regex engine to eliminate false positives (`c` in `css`, `java` in `javascript`). |
| **Date Consistency** | Unchecked freeform dates | Regex classification of date styles + penalty for mixed formats | Add Date Consistency sub-score (10% weight) to flag experience parsing risks. |
| **Title Matching** | General header token overlap | Weighted placement scoring: Headline (100) > Summary (75) > Overlap (50) | Add Target Job Title alignment check with placement weights. |
| **Document Diagnostics** | None (assumes text is valid) | 7 parseability checks (garbled glyphs, multi-column reading order, text layer) | Implement pre-scoring document diagnostic scanner for PDF/DOCX uploads. |
| **Page-Fit Auto-Tuning** | Heuristic CSS reduction | Bound-measured simulation testing height before applying | Implement DOM-measured single-page snap calculation. |
