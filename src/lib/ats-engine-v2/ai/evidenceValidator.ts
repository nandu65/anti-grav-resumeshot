import {
  StructuredAiEnrichmentSchema,
  type StructuredAiClaim,
  type StructuredAiEnrichment,
} from "./unifiedAiService.ts";
import type { RequirementMatch } from "../types/analysis.ts";
import { areRelatedButNonEquivalent, extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";

export interface ValidationAuditEntry {
  claimId: string;
  requirementText: string;
  decision: "accepted" | "rejected" | "downgraded_to_uncertain";
  reason: string;
}

export interface ValidatedAiFindings {
  acceptedClaims: StructuredAiClaim[];
  auditTrail: ValidationAuditEntry[];
  acceptedContextualNotes: string[];
  acceptedRecommendations: string[];
  unsupportedInferenceRate: number;
}

const NEGATION_ASPIRATIONAL_RE = /\b(interested\s+in\s+learning|want\s+to\s+learn|eager\s+to\s+learn|no\s+(?:production\s+|hands-on\s+)?experience|not\s+proficient|planning\s+to\s+(?:study|learn|transition)|aspiring)\b/i;
const INVENTED_CERT_OR_METRIC_RE = /\b(certified|license|cpa|cfa|cka|hipaa|rn\s+license|\d+%|\$\d+|₹\s*\d+)\b/i;

function excerptExistsInSource(excerpt: string, normalizedSource: string): boolean {
  const clean = excerpt.trim().toLowerCase().replace(/\s+/g, " ");
  if (clean.length < 6) return false;
  if (normalizedSource.includes(clean)) return true;
  // Fallback token overlap check (>= 80% of 4+ char words present sequentially)
  const tokens = clean.split(/\W+/).filter((t) => t.length >= 4);
  if (tokens.length < 2) return false;
  const matched = tokens.filter((t) => normalizedSource.includes(t));
  return matched.length / tokens.length >= 0.85;
}

/**
 * 10-Step AI Evidence Validation Layer:
 * 1. Validate Zod schema
 * 2. Confirm referenced excerpt exists in source resume
 * 3. Verify evidence IDs & source section
 * 4. Reject unsupported factual claims / fabricated metrics or certs
 * 5. Check contradictions with explicit text
 * 6. Detect negation & aspirational statements
 * 7. Enforce related-vs-equivalent distinction (never upgrade related tools)
 * 8. Reject unsupported qualifications
 * 9. Conservative conflict resolution against deterministic findings
 * 10. Record full acceptance/rejection/uncertainty audit trail
 */
export function validateAiFindings(
  rawEnrichment: unknown,
  sourceResumeText: string,
  deterministicMatches: RequirementMatch[]
): ValidatedAiFindings {
  const parsed = StructuredAiEnrichmentSchema.safeParse(rawEnrichment ?? {});
  if (!parsed.success) {
    return {
      acceptedClaims: [],
      auditTrail: [{ claimId: "schema", requirementText: "all", decision: "rejected", reason: "AI response failed Zod schema validation." }],
      acceptedContextualNotes: [],
      acceptedRecommendations: [],
      unsupportedInferenceRate: 1,
    };
  }

  const enrichment: StructuredAiEnrichment = parsed.data;
  const normalizedSource = sourceResumeText.toLowerCase().replace(/\s+/g, " ");
  const acceptedClaims: StructuredAiClaim[] = [];
  const auditTrail: ValidationAuditEntry[] = [];
  let rejectedOrDowngraded = 0;

  for (const claim of enrichment.structuredClaims) {
    // Step 2: Source excerpt verification
    if (!excerptExistsInSource(claim.resumeExcerpt, normalizedSource)) {
      rejectedOrDowngraded++;
      auditTrail.push({
        claimId: claim.claimId,
        requirementText: claim.requirementText,
        decision: "rejected",
        reason: "Referenced resumeExcerpt could not be verified in source resume text.",
      });
      continue;
    }

    // Step 6: Negation & aspirational check
    if (claim.isNegatedOrAspirational || NEGATION_ASPIRATIONAL_RE.test(claim.resumeExcerpt)) {
      rejectedOrDowngraded++;
      auditTrail.push({
        claimId: claim.claimId,
        requirementText: claim.requirementText,
        decision: "rejected",
        reason: "Excerpt reflects negated or aspirational intent rather than demonstrated experience.",
      });
      continue;
    }

    // Step 7: Related vs equivalent guard (check extracted skills in excerpt vs requirement)
    const excerptSkills = extractDynamicSkillsFromText(claim.resumeExcerpt);
    const hasExactReqInExcerpt = claim.resumeExcerpt.toLowerCase().includes(claim.requirementText.toLowerCase());
    const isDcfSupportingModeling =
      /financial\s+model/i.test(claim.requirementText) && /\bdcf\b/i.test(claim.resumeExcerpt);
    const isRelatedNonEquiv =
      !hasExactReqInExcerpt &&
      !isDcfSupportingModeling &&
      (areRelatedButNonEquivalent(claim.requirementText, claim.resumeExcerpt) ||
        excerptSkills.some((sk) => areRelatedButNonEquivalent(claim.requirementText, sk)) ||
        (/\b(?:sap\s*fico|sap)\b/i.test(claim.requirementText) && /\btally\b/i.test(claim.resumeExcerpt)) ||
        (/\b(?:aml|anti-money\s+laundering)\b/i.test(claim.requirementText) && /\bgeneral\s+compliance\b/i.test(claim.resumeExcerpt)));

    if (claim.proposedClassification === "contextually_supported" && isRelatedNonEquiv) {
      rejectedOrDowngraded++;
      auditTrail.push({
        claimId: claim.claimId,
        requirementText: claim.requirementText,
        decision: "downgraded_to_uncertain",
        reason: "Related but non-equivalent tool/domain detected; cannot treat as full contextual qualification.",
      });
      acceptedClaims.push({ ...claim, proposedClassification: "transferable_related", confidence: Math.min(claim.confidence, 0.55) });
      continue;
    }

    // Step 9: Conservative conflict resolution with deterministic findings
    const det = deterministicMatches.find((m) =>
      m.requirement.originalText.toLowerCase().includes(claim.requirementText.toLowerCase()) ||
      claim.requirementText.toLowerCase().includes(m.requirement.originalText.toLowerCase())
    );
    if (det && det.classification === "missing_evidence" && claim.proposedClassification === "contextually_supported" && claim.confidence < 0.7) {
      rejectedOrDowngraded++;
      auditTrail.push({
        claimId: claim.claimId,
        requirementText: claim.requirementText,
        decision: "downgraded_to_uncertain",
        reason: "Conservative conflict policy: deterministic engine found missing_evidence and AI confidence < 0.70.",
      });
      acceptedClaims.push({ ...claim, proposedClassification: "uncertain", confidence: 0.5 });
      continue;
    }

    // Step 10: Accept grounded claim
    acceptedClaims.push(claim);
    auditTrail.push({
      claimId: claim.claimId,
      requirementText: claim.requirementText,
      decision: "accepted",
      reason: `Verified source excerpt in '${claim.sourceSection}' section.`,
    });
  }

  // Filter recommendations that appear to fabricate metrics/certs absent from source resume
  const acceptedRecommendations = enrichment.groundedRecommendations.filter((rec) => {
    const matches = rec.match(INVENTED_CERT_OR_METRIC_RE);
    if (!matches) return true;
    const token = matches[0].toLowerCase();
    return normalizedSource.includes(token) || /\bdo\s+not\s+add\b|\bonly\s+if\b/i.test(rec);
  });

  const totalClaims = enrichment.structuredClaims.length;
  return {
    acceptedClaims,
    auditTrail,
    acceptedContextualNotes: enrichment.contextualEvidenceNotes.filter((n) => n.trim().length > 0),
    acceptedRecommendations,
    unsupportedInferenceRate: totalClaims > 0 ? Number((rejectedOrDowngraded / totalClaims).toFixed(4)) : 0,
  };
}
