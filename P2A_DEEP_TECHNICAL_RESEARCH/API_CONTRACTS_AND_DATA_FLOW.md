# Unified API Contracts & Data Flow Specification

**Document ID**: RS-P2A-API-01  
**Target**: Comprehensive Industry ATS API & Data Flow Analysis  
**Author**: Senior Software Architect, Security Engineer  
**Classification**: Engineering Benchmark & Specification  

---

## 1. Cross-Platform API Ingestion Comparison Matrix

| Platform | Ingestion Endpoint | Ingestion Method | Auth Pattern | Response Model | Async Polling? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Jobscan** | `POST /api/v4/scans` | `multipart/form-data` | Bearer JWT | Full JSON Match Schema | No (Synchronous 3–6s) |
| **Resume Worded** | `POST /api/v2/resumes/upload/` | `multipart/form-data` | Session Cookie + CSRF | `{"task_id": "rw_..."}` | Yes (Poll `/status/{id}`) |
| **Rezi** | `PUT /api/v4/resumes/{id}` | `application/json` | Firebase Bearer Token | JSON Document State + Score | No (Debounced 800ms) |
| **Teal HQ** | `POST /api/v1/jobs/analyze` | `application/json` | Bearer JWT | Extracted Entity Matrix | No (Synchronous 1–2s) |
| **Enhancv** | `POST /api/v2/documents/audit` | `multipart/form-data` | Session Token | 27-Check Hierarchical JSON | No (Synchronous 2–4s) |
| **Kickresume** | `POST /dashboard/analyse-resume/` | `multipart/form-data` | Session Cookie + Django CSRF | Redirect to Analysis View | Internal Worker Stream |
| **Resume.io** | `POST /api/builder/resume_upload/upload_and_parse` | `multipart/form-data` | reCAPTCHA v3 + Session | `{"documentId": "...", "redirectUrl": "..."}` | No (Synchronous redirect) |
| **Reactive-Resume** | `POST /api/resume/import` | `application/json` (Zod validated) | NextAuth JWT | Direct Document Object | Pure Local/Sync |
| **Resume-Matcher**| `POST /api/v1/ats/score` | `application/json` or `multipart` | API Key / Local | Weighted Score Payload | Synchronous Python API |

---

## 2. Standardized Resume Intermediate Representation (IR)

To prevent brittle parser dependencies, ResumeShot ATS Engine 2.0 must normalize all ingested resumes into a canonical **Intermediate Representation (IR)** before passing data to NLP and scoring microservices:

```json
{
  "$schema": "https://resumeshot.in/schemas/v2/resume-ir.json",
  "document_metadata": {
    "file_name": "candidate_resume.pdf",
    "file_size_bytes": 142080,
    "mime_type": "application/pdf",
    "page_count": 1,
    "has_text_layer": true,
    "font_anomalies_detected": false,
    "encoding_warnings": []
  },
  "contact_info": {
    "full_name": "Alex Mercer",
    "email": "alex.mercer@example.com",
    "phone": "+1-555-019-2834",
    "location": {
      "raw": "San Francisco, CA",
      "city": "San Francisco",
      "state": "CA",
      "country": "USA"
    },
    "linkedin_url": "https://linkedin.com/in/alexmercer",
    "portfolio_url": "https://alexmercer.dev"
  },
  "professional_summary": {
    "text": "Results-driven Senior Full Stack Engineer with 7+ years of experience...",
    "word_count": 48,
    "readability_grade": 9.2
  },
  "work_experience": [
    {
      "company": "Stripe",
      "job_title": "Senior Software Engineer",
      "location": "San Francisco, CA",
      "start_date": "2021-03",
      "end_date": "present",
      "is_current": true,
      "bullets": [
        {
          "raw_text": "Architected distributed payment reconciliation microservice processing $40M daily volume, reducing latency by 35%.",
          "action_verb": "Architected",
          "is_strong_verb": true,
          "has_metric": true,
          "extracted_metrics": ["$40M", "35%"],
          "word_count": 16,
          "hard_skills": ["Microservices", "Distributed Systems"]
        }
      ]
    }
  ],
  "education": [
    {
      "institution": "University of California, Berkeley",
      "degree": "B.S. in Computer Science",
      "graduation_year": "2018",
      "gpa": "3.85"
    }
  ],
  "skills": {
    "hard_skills": ["TypeScript", "React", "Node.js", "PostgreSQL", "Docker", "AWS"],
    "soft_skills": ["Technical Mentorship", "Cross-functional Leadership"],
    "categorized": {
      "Languages": ["TypeScript", "Python", "Go"],
      "Frameworks": ["React", "Next.js", "Express"],
      "Databases": ["PostgreSQL", "Redis"]
    }
  },
  "custom_sections": [
    {
      "title": "Patents",
      "normalized_category": "certifications_and_awards",
      "items": ["US Patent 11,492,821: Distributed consensus under network partitioning"]
    }
  ]
}
```

---

## 3. End-to-End Data Pipeline Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User as Candidate Browser
    participant API as ResumeShot Ingestion Gateway
    participant DocExtract as Document Extraction Worker
    participant IR as Resume Normalizer (IR Builder)
    participant NLP as ATS Engine 2.0 Scoring Pipeline
    participant DB as PostgreSQL & Supabase Storage

    User->>API: POST /api/v2/resume/scan (Resume File + JD)
    API->>DB: Store raw PDF in encrypted storage
    API->>DocExtract: Submit binary buffer
    DocExtract->>DocExtract: Layout extraction, font encoding check, gutter read
    DocExtract->>IR: Raw text segments + bounding boxes
    IR->>IR: Structure into canonical Resume IR Schema
    IR->>NLP: Forward Resume IR + Target Job Description
    
    par Parallel Scoring Phase
        NLP->>NLP: Pillar 1: Searchability & Title Placement
        NLP->>NLP: Pillar 2: Hard & Soft Skills Coverage (Bounded Regex)
        NLP->>NLP: Pillar 3: Recruiter Tips & Brevity Checks
        NLP->>NLP: Pillar 4: Bullet Quality (Verb + Context + Metric)
        NLP->>NLP: Pillar 5: Document Diagnostics & Format Safety
    end
    
    NLP->>DB: Persist scan record & category score ledger
    NLP->>API: Return unified ATS Diagnostic Score Card
    API->>User: Render interactive feedback & tailoring suggestions
```

---

## 4. Error Handling, Rate Limiting & Edge Resilience

1. **Unreadable Document Fallback**: If a candidate uploads a scanned image or non-extractable PDF, the extraction worker immediately aborts before NLP scoring, returning HTTP 422:
   ```json
   {
     "error": "OCR_REQUIRED_UNREADABLE_TEXT_LAYER",
     "message": "The uploaded PDF contains no digital text layer. It appears to be an image or scanned document. ATS scanners cannot read scanned images."
   }
   ```
2. **Rate Limiting**:
   - Free Tier: Max 5 scans per rolling 24-hour window per IP / user.
   - Pro Tier: Max 50 scans per day with priority worker queuing.
3. **Payload Sanitization**: Strict input length capping (max 10 MB for PDF/DOCX; max 15,000 characters for job descriptions) prevents memory exhaustion attacks.
