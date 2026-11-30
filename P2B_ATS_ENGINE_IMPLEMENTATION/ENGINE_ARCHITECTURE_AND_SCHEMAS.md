# Engine Architecture and Canonical Schemas

## 1. Modular Directory Layout (`src/lib/ats-engine-v2/`)

- `types/` — Versioned Zod & TypeScript schemas (`canonical.ts`, `diagnostics.ts`, `jobDescription.ts`, `analysis.ts`)
- `parsing/` — `documentParser.ts` (PDF.js layout-aware parser, Mammoth DOCX + HTML table detector, TXT, Builder JSON serializer)
- `diagnostics/` — `documentDiagnostics.ts` (CID glyph detection, image-only PDFs, reading order, column interleaving risk, date consistency, contact checks)
- `extraction/` — `dateParser.ts`, `resumeExtractor.ts`, `jdExtractor.ts`
- `skills/` — `taxonomy.ts`, `skillNormalizer.ts`, `matchingEngine.ts`
- `experience/` — `experienceAnalyzer.ts` (overlapping employment deduplication, relevant vs total tenure, title inflation, education equivalence)
- `writing/` — `writingAnalyzer.ts` (bullet-level analysis, INR/USD/EUR metrics, qualitative outcome recognition)
- `scoring/` — `scoringConfig.ts`, `jobCompatibilityScorer.ts`, `atsReadinessScorer.ts`, `recruiterQualityScorer.ts`
- `recommendations/` — `recommendationEngine.ts` (8-category prioritized recommendations with `requiresUserConfirmation` flags)
- `caching/` — `analysisCache.ts` (user-isolated TTL cache + in-flight request deduplication)
- `security/` — `inputSanitizer.ts` (prompt-injection neutralization + PII redaction)
- `engine.ts` — `runAtsEngineV2` orchestrator & `isAtsEngineV2FeatureEnabled()`

## 2. Sample API Response (`runAtsEngineV2` Output Structure)

```json
{
  "analysisId": "ats2_...",
  "engineVersion": "2.0.0",
  "schemaVersion": "2.0.0",
  "analysisMode": "jd_targeted",
  "scores": {
    "jobCompatibility": {
      "score": 89,
      "configVersion": "2.0.0",
      "confidence": 0.9,
      "unavailableReason": null,
      "subcomponents": [
        { "key": "mandatory_requirements", "label": "Mandatory Requirements", "earned": 35.1, "max": 42.11, "applicable": true },
        { "key": "preferred_requirements", "label": "Preferred Requirements", "earned": 15.79, "max": 15.79, "applicable": true },
        { "key": "relevant_experience", "label": "Relevant Experience", "earned": 21.05, "max": 21.05, "applicable": true },
        { "key": "education_certifications", "label": "Education & Certifications", "earned": 10.53, "max": 10.53, "applicable": true }
      ]
    },
    "atsReadiness": { "score": 96, "configVersion": "2.0.0", "confidence": 0.98 },
    "recruiterQuality": { "score": 88, "configVersion": "2.0.0", "confidence": 0.98 }
  },
  "overallConfidence": 0.95,
  "performance": {
    "totalDurationMs": 3,
    "aiUsed": false,
    "aiFallbackUsed": false,
    "cacheHit": false,
    "inputTokens": 0,
    "outputTokens": 0,
    "estimatedCostInr": 0
  }
}
```
