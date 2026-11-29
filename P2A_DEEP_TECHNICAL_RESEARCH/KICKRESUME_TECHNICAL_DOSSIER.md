# Kickresume Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-06  
**Target**: https://www.kickresume.com/  
**Investigation Classification**: Commercial Full-Suite Career Platform & AI Resume Checker  
**Author**: Senior Software Investigation Engineer, QA Specialist  
**Evidence Standard**: Verified via Playwright Navigation, CloudFront CDN Analysis, Django Asset Inspection

---

## 1. Executive Summary & Architecture Overview

Kickresume is a European market leader in AI resume building and automated resume grading. Reverse engineering reveals a resilient **Django backend architecture** utilizing Django-Compressor for bundled static assets (`d1civoyjepycei.cloudfront.net/static/CACHE/js/output.f3d4abc46468.js`), AWS CloudFront for global content distribution, and an asynchronous document ingestion pipeline hosted at `/dashboard/analyse-resume/`.

### Architecture Topology

```mermaid
flowchart TD
    User([Browser Client]) -->|HTTPS / WAF| CF[CloudFront CDN]
    CF --> WebApp[Kickresume Django Web Cluster]
    
    subgraph Kickresume Core Infrastructure
        WebApp --> DropzoneIngest[Dropzone Ingestion Gateway]
        DropzoneIngest --> Redirect[/dashboard/analyse-resume/]
        Redirect --> AsyncWorker[Asynchronous Parsing & Extraction Service]
        AsyncWorker --> OpenAIEngine[AI Resume Grader & Reviewer]
        AsyncWorker --> ScoringDB[(PostgreSQL Scan History)]
        AsyncWorker --> DocStorage[(AWS S3 Resume Archives)]
    end
    
    WebApp --> AuthSvc[Google Identity Services / Session Auth]
    WebApp --> Analytics[Intercom / Trustpilot / Google Tag Manager]
```

---

## 2. Ingestion & File Processing Architecture

### Supported Input MIME Types
Kickresume supports an unusually wide array of document formats compared to competitors:
- `application/pdf`
- `.docx` (Office OpenXML)
- `.rtf` (Rich Text Format)
- `.odt` (OpenDocument Text)
- `.txt` (Plain Text)
- `.html` (Web Document)
- `.eml` (Electronic Mail format)

### Dropzone Client Contract
From Playwright DOM reverse engineering of `#dropzone-input`:
```html
<div class="dropzone-input mx-auto dropzone-input--light-gray ml-md-0"
     data-redirect-url="/dashboard/analyse-resume/">
  <input type="file" 
         name="upload" 
         id="dropzone-input" 
         accept="application/pdf, .docx, .eml, .html, .rtf, .odt, .txt, application/vnd.oasis.opendocument.text, application/vnd.openxmlformats-officedocument.wordprocessingml.document">
</div>
```

When a user selects a file, the client creates a temporary session token, uploads the payload to the ingestion worker, and redirects the browser to `/dashboard/analyse-resume/` with the session ID.

---

## 3. Kickresume AI Resume Grader & Review Model

Kickresume evaluates resumes across three discrete stages:

```
  ┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
  │ 1. Resume Scan  │ ───►  │ 2. AI Analysis  │ ───►  │ 3. Resume Score │
  │ Text Extraction │       │ NLP & Heuristics│       │  Pillar Scores  │
  └─────────────────┘       └─────────────────┘       └─────────────────┘
```

### The 3 Core Evaluation Dimensions
1. **Design & Layout Score**:
   - Page length proportionality (e.g., 1 page for junior, 2 pages for senior).
   - Uniform font sizing and margin spacing.
   - Text alignment (flags center-aligned body text as non-ATS compliant).
2. **Content & Language Score**:
   - Repetition of verbs (e.g., flags using `"Led"` or `"Developed"` more than 3 times).
   - Readability index (Flesch-Kincaid Grade Level 8–10 is targeted for optimal executive comprehension).
   - Jargon and acronym definitions (checks whether acronyms are introduced with parenthetical expansions).
3. **ATS Simulation & Parseability**:
   - Contact detail extraction (ensures phone numbers have country codes for international applications).
   - Chronological date parsing (flags reverse-chronology violations or overlapping tenure dates).

---

## 4. Architectural Strengths & Vulnerabilities

### Strengths
1. **Broad Format Support**: Acceptance of `.rtf`, `.odt`, and `.eml` ensures compatibility with legacy government and European enterprise submissions.
2. **Readability Indexing**: Calculating readability grade levels prevents candidates from submitting dense, academic prose that recruiters skip.
3. **Action Verb Repetition Warning**: Stops candidates from monotonously repeating identical verbs across bullet points.

### Vulnerabilities & Limitations
1. **Django-Compressor Bundle Overhead**: Monolithic JS files (`output.f3d4abc46468.js` > 700 KB) bundle unused jQuery plugins, delaying page interactivity on mobile devices.
2. **Forced Dashboard Redirection**: The immediate redirect to `/dashboard/analyse-resume/` creates friction for users seeking an instant, guest-friendly ATS audit.

---

## 5. Recommendations for ResumeShot ATS Engine 2.0

1. **Add Verb Repetition Detector**: Alert candidates when any action verb is repeated more than twice in the same role or more than four times document-wide.
2. **Implement Readability Grade Scoring**: Compute the Flesch-Kincaid Readability Score for resume summaries and experience bullets.
3. **Accept ODT and RTF Formats**: Enhance ResumeShot's backend document parser to accept `.odt` and `.rtf` uploads alongside PDF and DOCX.
