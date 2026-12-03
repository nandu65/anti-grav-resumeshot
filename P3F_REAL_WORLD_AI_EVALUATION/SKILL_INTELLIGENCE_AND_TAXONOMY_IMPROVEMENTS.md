# Skill Intelligence & Taxonomy Improvements (P3F)

## 1. Real-World Skill Findings
- Across 117 Indian MBA/Finance placement PDFs, only `1/117` had `0` extracted skills after `extractDynamicSkillsFromText`.
- Directional skill relationships in [skillNormalizer.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/skills/skillNormalizer.ts) preserve strict boundaries: `Tally ERP`/`Tally Prime` vs `SAP FICO` (`competing_tool`), `Salesforce` vs `HubSpot` (`competing_tool`), `DCF` -> `Financial Modeling` (`related_competency`), and `Financial Modeling` != `CAPM` (`unsupported_substitution`).

## 2. Occupational Knowledge & Domain Weighting
- Added `occ_frontend_engineer` to [occupationalKnowledge.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/career/occupationalKnowledge.ts) and downweighted generic cross-domain skills (`Microsoft Excel`, `Reporting`, `Communication`, `Stakeholder Management`) from `1.5x` to `0.4x` in [careerIntelligenceEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/career/careerIntelligenceEngine.ts) so specialized domain competencies govern role ranking.
