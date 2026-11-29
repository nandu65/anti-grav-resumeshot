# Open-Source Backend Components & Production Algorithms

**Document ID**: RS-P2A-OSS-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Classification**: Open-Source Engineering Benchmark  
**Author**: Lead Software Architect  

---

## 1. Verified Open-Source Production Repositories

| Repository | Focus Area | License | Architecture | Core Strengths |
| :--- | :--- | :--- | :--- | :--- |
| **`srbhr/Resume-Matcher`** | ATS parsing & scoring | Apache 2.0 | FastAPI + Spacy / NLTK | Deterministic scoring weights, regex boundary matching, CID corruption checks |
| **`AmruthPillai/Reactive-Resume`** | Open-source resume builder | MIT | Next.js 14 + NestJS + Puppeteer | Strict Zod schema, DOM bounding box page-fit simulation (`proposal-page-fit.ts`) |
| **`xitanggg/open-resume`** | Client-side resume builder | MIT | Next.js + React + PDF.js | Client-side local parsing and real-time canvas rendering |

---

## 2. Reusable Architectural Patterns for ResumeShot

### 1. Bounded Tokenization Regex (`Resume-Matcher`)
Prevents naive substring collision (e.g., matching `"C"` in `"CSS"` or `"Go"` in `"Google"`):
```python
REGEX_PATTERN = r'(?<![\w\.\+#]){term}(?![\w\.\+#])'
```

### 2. Page-Fit Overflow Boundary Calculation (`Reactive-Resume`)
Calculates whether added text causes physical page overflow:
```typescript
export function calculatePageOverflow(contentHeightPx: number, pageCapacityPx: number = 1122): boolean {
  const pageIndex = Math.floor(contentHeightPx / pageCapacityPx);
  const remainingInPage = (pageIndex + 1) * pageCapacityPx - contentHeightPx;
  return remainingInPage < 40; // Less than 40px triggers overflow warning
}
```

### 3. Date Parsing Normalization (`checks.py`)
Converts heterogeneous date strings into uniform ISO intervals for accurate tenure computation.
