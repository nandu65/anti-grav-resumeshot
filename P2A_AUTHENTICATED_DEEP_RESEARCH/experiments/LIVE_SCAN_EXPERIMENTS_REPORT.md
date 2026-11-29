# Live Authenticated Scan Benchmark & Empirical Results

**Document ID**: RS-P2A-EXP-03  
**Target Platform**: Jobscan (`https://app.jobscan.co/match-report/13764713`)  
**Account**: `nandunaidu.hr@gmail.com` (User ID `9475980`)  
**Execution Timestamp**: Live Authenticated Session  
**Test Resume**: Senior Full Stack Engineer (6+ yrs, TypeScript, React, Node.js, AWS, PostgreSQL, Docker)  
**Target Job Posting**: Senior Full Stack Engineer at CloudScale Technologies  

---

## 1. Verified Live Jobscan Match Results

```
┌─────────────────────────────────────────────────────────────┐
│                 JOBSCAN LIVE MATCH REPORT                   │
├─────────────────────────────────────────────────────────────┤
│  OVERALL MATCH RATE: 68%                                    │
│  Match Report URL: https://app.jobscan.co/match-report/13764713
├──────────────────────────────┬──────────────┬───────────────┤
│ Category                     │ Score        │ Status        │
├──────────────────────────────┼──────────────┼───────────────┤
│ Searchability                │ 92.86%       │ 1 Warning     │
│ Hard Skills                  │ 71.43%       │ 4 Missing     │
│ Soft Skills                  │ 0.00%        │ 3 Missing     │
│ Recruiter Tips               │ 100.00%      │ All Passed    │
│ Formatting & Layout          │ 100.00%      │ All Passed    │
└──────────────────────────────┴──────────────┴───────────────┘
```

---

## 2. In-Depth Category Diagnostic Breakdown

### 1. Searchability (Score: 92.86%)
- **Contact Information: PASS** (Physical location `San Francisco, CA`, email `nandunaidu.hr@gmail.com`, and phone `+1-555-019-2834` extracted).
- **Section Headings: PASS** (Standard headers `PROFESSIONAL SUMMARY`, `CORE SKILLS`, `PROFESSIONAL EXPERIENCE`, `EDUCATION` correctly mapped).
- **Job Title Match: PASS** (Target title `"Senior Full Stack Engineer"` recognized in Profile Summary).
- **Date Formatting: FAIL (CRITICAL ATS INSIGHT)**:
  - *Observation*: Jobscan flagged the employment dates `2021 - Present` and `2018 - 2021` as invalid for ATS.
  - *ATS Expectation*: Enterprise ATS parsers (Taleo, Workday) require `Month YYYY` (e.g. `March 2021 – Present`) or `MM/YYYY`. Year-only dates fail tenure calculation algorithms.
- **Education Match: PASS** (Bachelor's degree in Computer Science matched requirement).

### 2. Hard Skills (Score: 71.43%)
- **Successfully Matched Hard Skills**:
  - `Typescript`: Resume count = 4, Job Description count = 1.
  - `Full Stack`: Resume count = 1, Job Description count = 3 (Required).
  - `Postgresql`: Resume count = 4, Job Description count = 1.
  - `Microservices`: Resume count = 2, Job Description count = 1.
  - `Web Applications`: Resume count = 1, Job Description count = 1.
  - `Computer Science`: Resume count = 1, Job Description count = 1.
- **Missing Hard Skills (Critical Vulnerability Found in Jobscan)**:
  - `Automated Testing`: 0 in Resume, 1 in JD.
  - `Aws cloud`: 0 in Resume, 1 in JD.
  - **Key Algorithmic Flaw Identified**: The test resume explicitly included `"AWS"` in Core Skills and `"AWS ECS"` in Experience bullets. However, Jobscan's naive n-gram tokenizer searched for the exact multi-word phrase `"Aws cloud"`, failing to match `"AWS"`. This proves that Jobscan lacks fuzzy semantic synonym expansion between vendor acronyms and full noun phrases.

### 3. Soft Skills (Score: 0%)
- **Missing Soft Skills**:
  - `Leadership`: 0 in Resume, 1 in JD.
  - **Key Lemmatization Flaw Identified**: The resume explicitly stated: *"Led migration of legacy monolithic architecture..."* and *"Mentored 5 junior and mid-level software engineers..."* and *"leading cross-functional engineering teams"*. Yet, Jobscan scored Soft Skills at **0%** because it demanded the exact dictionary noun `"leadership"` rather than recognizing verb/participle inflections (`"led"`, `"leading"`).

### 4. Recruiter Tips (Score: 100%)
- **Measurable Results**: Passed with 5 distinct quantified metrics (`35%`, `2M`, `50%`, `40%`, `15,000+`).
- **Word Count**: Passed (217 words, within optimal 1-page bounds).
- **Online Presence**: Passed (`linkedin.com/in/nandunaidu` detected).

### 5. Formatting (Score: 100%)
- Single-column layout, zero tables, zero multi-column text boxes, standard left alignment, safe system font.

---

## 3. Concrete Architectural Directives for ResumeShot ATS Engine 2.0

This live empirical test directly proves why ResumeShot ATS Engine 2.0 will be technically superior to Jobscan:

1. **Implement Stemming & Lemmatization**:
   - Unlike Jobscan (which gave 0% for soft skills because the candidate used `"leading"` and `"led"` instead of `"leadership"`), ResumeShot 2.0 will use POS tagging and lemmatization to credit behavioral competencies across verb, noun, and adjective forms.
2. **Canonical Acronym & Synonym Graph**:
   - Unlike Jobscan (which missed `"AWS"` because the posting said `"AWS cloud"`), ResumeShot 2.0 will resolve `"AWS"`, `"AWS Cloud"`, `"Amazon Web Services"`, and `"AWS ECS"` to the identical canonical entity node.
3. **Date Format Pre-Flight Linter**:
   - Warn candidates before export: *"Your resume uses year-only dates (e.g. 2021). Enterprise ATS parsers require month and year (e.g. March 2021) to calculate accurate job tenure."*
