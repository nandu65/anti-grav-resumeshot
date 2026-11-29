# ATS Consistency Test Report: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Test Suite:** ATS Scoring Engine & Keyword Rubric  

---

## 1. Objective

Verify that the ATS scoring engine is 100% deterministic, mathematically consistent, and identical across all touchpoints:
1. `TryNow.tsx` (Landing Page / Quick ATS Scan)
2. `Dashboard.tsx` (Authenticated Dashboard Upload)
3. `analyze-resume` Edge Function (AI Tailoring Engine)
4. Client-side ATS scoring utility (`src/lib/atsScore.ts`)

---

## 2. Test Cases & Results

### Test Case 1: Deterministic Consistency (Identical Inputs -> Identical Scores)
- **Input Resume:** Sample Senior Full Stack Engineer (Alex Morgan)
- **Input Job Description:** Senior Full Stack Engineer (React, TypeScript, Node.js, AWS)
- **Run 1 Result:** Score = 74, Keyword Match: 26/35, Skills: 16/20, Experience: 12/15, Structure: 10/10, Impact: 4/10, Readability: 6/10
- **Run 2 Result:** Score = 74 (Identical)
- **Run 3 Result:** Score = 74 (Identical)
- **TryNow Score vs Dashboard Score:** Delta = 0 points. **PASSED**

### Test Case 2: Mathematical Category Sum
- Category Max Weights:
  - Keyword Match: 35
  - Skills Alignment: 20
  - Experience Relevance: 15
  - Resume Structure: 10
  - Impact & Metrics: 10
  - Readability & Verbs: 10
  - **Total:** 100
- **Verification:** `breakdown.reduce((sum, item) => sum + item.score, 0) === ats_score` for all benchmark resumes. **PASSED**

### Test Case 3: Empty / No-JD Robustness
- **Input:** Standard SWE Resume + Blank / Null JD
- **Engine Behavior:** Falls back to core resume structure, quantified impact, action verbs, and detected industry skills with neutral 60% baseline.
- **Result:** No NaN, no undefined, no unhandled exceptions. **PASSED**

### Test Case 4: Non-Technical / Cross-Domain Resume Benchmarks
- Tested across Banking & Finance Operations (Bank of America GBO sample), HR Management, Healthcare, and Marketing roles.
- Identified genuine domain keywords and calculated proportional scores without hallucinations. **PASSED**
