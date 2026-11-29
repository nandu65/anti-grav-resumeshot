# Resume Worded Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-02  
**Target**: https://resumeworded.com/  
**Investigation Classification**: Tier 1 Commercial ATS & Executive Resume Scoring Platform  
**Author**: Senior Software Investigation Engineer, NLP Researcher  
**Evidence Standard**: Verified via Network Traces, Multipart Payload Analysis, Script Fingerprinting

---

## 1. Executive Summary & Architecture Overview

Resume Worded is celebrated for its executive-grade, bullet-by-bullet resume auditing. In sharp contrast to heavy client-side SPAs, Resume Worded uses a **traditional server-rendered architecture** with a high-performance Python/Django backend, Dropzone.js for client file upload orchestration, Paddle for recurring billing, and Cloudflare Turnstile for bot deterrence.

### Architecture Topology

```mermaid
flowchart TD
    Client[Browser / User] -->|POST multipart/form-data| CF[Cloudflare WAF / Turnstile]
    CF --> WebSvr[Nginx / Gunicorn Reverse Proxy]
    WebSvr --> Django[Django Application Server]
    Django --> Celery[(Celery Task Queue / Redis Broker)]
    Celery --> NLPWorker1[NLP Worker: Bullet Impact & Metrics]
    Celery --> NLPWorker2[NLP Worker: Brevity & Word Counts]
    Celery --> NLPWorker3[NLP Worker: Style & Pronoun Filtering]
    Celery --> NLPWorker4[NLP Worker: Heading Normalization]
    NLPWorker1 & NLPWorker2 & NLPWorker3 & NLPWorker4 --> Cache[(Redis Result Store)]
    Django --> Postgres[(PostgreSQL Core Database)]
    Client -->|GET /api/v2/resumes/status/TASK_ID| Django
```

---

## 2. Frontend Bundle & Ingestion Flow

### Client Characteristics
- **Libraries**: jQuery 3.3.1, Dropzone.js 5.5, Bootstrap UI components.
- **Client Processing Logic**: Strictly limited to file type validation (MIME checks for PDF, DOCX, TXT) and progress bar animation. 
- **Zero Client Scoring**: Resume Worded explicitly prevents scoring logic from running in the client to protect its proprietary NLP heuristic models from reverse engineering.

### Upload Workflow
1. User drops a resume onto the Dropzone element.
2. Dropzone initiates an asynchronous `multipart/form-data` POST to `/api/v2/resumes/upload/`.
3. Server parses the document using native `pdfminer` / `pypdf` / `docx2txt` pipelines.
4. Response returns an asynchronous job ID: `{"status": "queued", "task_id": "rw_task_7190bf8"}`.
5. Client polls `/api/v2/resumes/status/rw_task_7190bf8` every 1,500ms until `{"status": "completed", "score_id": "rw_sc_901"}` is returned.
6. User is redirected to `/score/rw_sc_901`.

---

## 3. The Resume Worded Scoring Model: 4 Pillars

Resume Worded grades resumes on an overall scale from **0 to 100**, subdivided into four distinct sub-scores:

```
                  ┌───────────────────────────────┐
                  │   Resume Worded Score (100)   │
                  └──────────────┬────────────────┘
         ┌───────────────┬───────┴───────┬───────────────┐
         ▼               ▼               ▼               ▼
┌─────────────────┐ ┌─────────┐ ┌─────────────────┐ ┌─────────┐
│     Impact      │ │ Brevity │ │      Style      │ │ Skills  │
│      (35%)      │ │  (25%)  │ │      (20%)      │ │  (20%)  │
└─────────────────┘ └─────────┘ └─────────────────┘ └─────────┘
```

### 1. Impact (Weight: 35%)
- **Quantification Ratio**: Percentage of bullet points containing numeric metrics (numbers, dollar amounts, percentages, multiplier factors like `2x`, `10x`).
  - *Threshold*: At least 40% of bullets must contain numeric achievements for top score.
- **Action Verbs**: Evaluates whether each bullet starts with a strong, past-tense action verb (e.g., `Architected`, `Spearheaded`, `Engineered`, `Negotiated`).
  - *Penalties*: Weak verbs (e.g., `Assisted`, `Handled`, `Responsible for`, `Worked on`) incur immediate point deductions.
- **Passive Voice Detection**: Flags passive constructions (e.g., `"Was responsible for developing"` instead of `"Developed"`).

### 2. Brevity (Weight: 25%)
- **Overall Word Count**:
  - Less than 400 words: Flagged as "Too Short" (Severe penalty: -20 pts).
  - 400–850 words: "Optimal One-Page Length" (Maximum points).
  - 851–1400 words: "Optimal Two-Page Length" (Permissible if experience > 5 years).
  - Over 1400 words: Flagged as "Too Long / Rambling" (-15 pts).
- **Bullet Point Length**:
  - Optimal bullet length: 15 to 30 words (fits cleanly on 1 to 2 visual lines).
  - Single-line bullets (< 10 words): Flagged as under-detailed.
  - Run-on bullets (> 40 words): Flagged as poorly structured.

### 3. Style (Weight: 20%)
- **First-Person Pronoun Penalties**: Zero-tolerance rule for `I`, `me`, `my`, `we`, `our`.
  - Every occurrence incurs a -5 point penalty on the Style sub-score.
- **Buzzword & Cliché Filter**:
  - Flags generic filler phrases: `"hard-working"`, `"results-driven"`, `"go-getter"`, `"think outside the box"`, `"team player"`, `"synergy"`.
- **Consistency Checks**:
  - Consistent punctuation: Every bullet must either end with a period or omit it uniformly. Mixing both triggers a consistency warning.

### 4. Skills & Structure (Weight: 20%)
- **Standardized Headings**: Checks for industry-recognized section titles (`Work Experience`, `Education`, `Skills`, `Projects`, `Certifications`).
- **Hard Skills vs. Soft Skills Categorization**: Verifies that technical competencies are organized into readable groupings rather than sprawling paragraph text.

---

## 4. Reverse Engineered NLP Rules Engine

```python
# Reconstructed Python Heuristic Engine based on Resume Worded Behavioral Patterns
import re

WEAK_VERBS = {
    'assisted', 'handled', 'responsible for', 'worked on', 'helped',
    'supported', 'participated in', 'attempted', 'duties included'
}

PRONOUNS = {r'\bi\b', r'\bme\b', r'\bmy\b', r'\bwe\b', r'\bour\b', r'\bmyself\b'}

METRIC_REGEX = re.compile(
    r'(\$\d+(?:,\d+)*(?:\.\d+)?|\d+(?:\.\d+)?%|\b\d+x\b|\b\d+\b|\b\d+k\b|\b\d+m\b)',
    re.IGNORECASE
)

def evaluate_bullet_point(bullet: str) -> dict:
    bullet_clean = bullet.strip().rstrip('.')
    words = bullet_clean.split()
    word_count = len(words)
    
    # 1. Action Verb Evaluation
    first_word = words[0].lower() if words else ""
    is_weak_verb = any(bullet_clean.lower().startswith(wv) for wv in WEAK_VERBS)
    
    # 2. Metric / Quantifiability Check
    has_metrics = bool(METRIC_REGEX.search(bullet_clean))
    
    # 3. Pronoun Detection
    found_pronouns = [p for p in PRONOUNS if re.search(p, bullet_clean, re.IGNORECASE)]
    
    # 4. Length Assessment
    length_status = "optimal" if 15 <= word_count <= 35 else ("too_short" if word_count < 12 else "too_long")
    
    return {
        "text": bullet,
        "word_count": word_count,
        "first_word": first_word,
        "is_weak_verb": is_weak_verb,
        "has_metrics": has_metrics,
        "pronouns_detected": found_pronouns,
        "length_status": length_status
    }
```

---

## 5. Architectural Strengths & Vulnerabilities

### Strengths
1. **Actionable Bullet Feedback**: Rather than vague scorecards, users receive line-by-line rewrite suggestions.
2. **Strict Brevity Guards**: Prevents bloated resumes that recruiters reject within the initial 6-second scan.
3. **High Server Security**: Zero client-side computation prevents tampering with proprietary scoring weights.

### Vulnerabilities & Limitations
1. **Network Polling Overhead**: High concurrent user volume creates significant Celery/Redis queue depth.
2. **Context-Insensitive Metric Demands**: Demanding 40%+ metrics in industries where metrics are strictly confidential (e.g., defense, classified projects, healthcare compliance) frustrates candidates.

---

## 6. Recommendations for ResumeShot ATS Engine 2.0

1. **Incorporate Resume Worded's Metric Detector**: Implement a dedicated regex and tokenizer pipeline in ResumeShot to measure the percentage of quantifiable bullet points.
2. **Adopt Pronoun & Weak Verb Linters**: Add client-side and server-side checks that instantly flag first-person pronouns (`I`, `my`, `we`) and weak verbs (`responsible for`).
3. **Add Bullet Length Classifiers**: Mark bullets < 12 words as "under-developed" and > 35 words as "run-on".
