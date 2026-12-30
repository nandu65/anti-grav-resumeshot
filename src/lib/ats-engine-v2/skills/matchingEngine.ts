import type { CanonicalResume } from "../types/canonical.ts";
import type { JobRequirement, StructuredJobDescription } from "../types/jobDescription.ts";
import type { MatchClassification, RequirementMatch } from "../types/analysis.ts";
import {
  areRelatedButNonEquivalent,
  buildBoundedSkillRegex,
  extractDynamicSkillsFromText,
  extractUnseenSkillsFromJd,
  findTaxonomyEntry,
  isShortTokenDisambiguatedMatch,
  lemmatizeText,
} from "./skillNormalizer.ts";

const NEGATION_OR_ASPIRATION_RE = /\b(interested\s+in\s+learning|want\s+to\s+learn|eager\s+to\s+learn|hoping\s+to\s+learn|no\s+(?:production\s+|hands-on\s+)?experience\s+(?:in|with|yet)|not\s+proficient\s+in|beginner\s+interest\s+in|planning\s+to\s+(?:study|learn|transition)|without\s+(?:production\s+|hands-on\s+)?experience)\b/i;

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "for", "on", "with", "by", "at", "as",
  "is", "are", "be", "this", "that", "from", "will", "can", "have", "has", "strong",
  "experience", "years", "year", "required", "preferred", "ability", "knowledge", "skills",
  "skill", "proficient", "proficiency", "working", "understanding", "demonstrated",
]);

function checkTermInText(term: string, text: string): boolean {
  const clean = term.trim();
  if (!clean) return false;
  if (clean.length <= 2) {
    return isShortTokenDisambiguatedMatch(clean, text);
  }
  return buildBoundedSkillRegex(clean, false).test(text);
}

function isSentenceNegatedForTerm(sentence: string, term: string): boolean {
  if (!NEGATION_OR_ASPIRATION_RE.test(sentence)) return false;
  return checkTermInText(term, sentence);
}

function collectResumeSentences(resume: CanonicalResume): { text: string; section: string; isExperienceBacked: boolean }[] {
  const segments: { text: string; section: string; isExperienceBacked: boolean }[] = [];

  if (resume.summary?.value) {
    segments.push({ text: resume.summary.value, section: "summary", isExperienceBacked: false });
  }
  for (const exp of [...resume.workExperience, ...resume.internshipExperience]) {
    segments.push({
      text: [exp.role.value, exp.company.value].filter(Boolean).join(" at "),
      section: exp.employmentType === "internship" ? "internship" : "experience",
      isExperienceBacked: true,
    });
    for (const b of exp.bullets) {
      segments.push({
        text: b.value,
        section: exp.employmentType === "internship" ? "internship" : "experience",
        isExperienceBacked: true,
      });
    }
  }
  for (const proj of resume.projects) {
    segments.push({
      text: `${proj.name.value} ${proj.techStack.join(" ")}`,
      section: "projects",
      isExperienceBacked: true,
    });
    for (const b of proj.bullets) {
      segments.push({ text: b.value, section: "projects", isExperienceBacked: true });
    }
  }
  for (const edu of resume.education) {
    segments.push({ text: `${edu.degree.value} ${edu.institution.value} ${edu.details}`, section: "education", isExperienceBacked: false });
  }
  for (const sk of [...resume.technicalSkills, ...resume.functionalSkills, ...resume.softSkills]) {
    segments.push({ text: sk.value, section: "skills", isExperienceBacked: false });
  }
  for (const cert of resume.certifications) {
    segments.push({ text: cert.name.value, section: "certifications", isExperienceBacked: true });
  }
  for (const lic of resume.professionalLicenses) {
    segments.push({ text: lic.name.value, section: "licenses", isExperienceBacked: true });
  }
  for (const ach of resume.achievements) {
    segments.push({ text: ach.value, section: "achievements", isExperienceBacked: true });
  }
  for (const cs of resume.customSections) {
    for (const item of cs.items) {
      segments.push({ text: item.value, section: cs.heading, isExperienceBacked: false });
    }
  }

  return segments;
}

function contentTokens(text: string): string[] {
  return lemmatizeText(text)
    .replace(/[^a-z0-9+#./\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

function matchSingleTerm(
  term: string,
  segments: { text: string; section: string; isExperienceBacked: boolean }[],
  resumeSkills: string[]
): {
  classification: MatchClassification;
  confidence: number;
  evidence: RequirementMatch["resumeEvidence"];
  explanation: string;
} {
  const taxonomy = findTaxonomyEntry(term);
  const canonical = taxonomy?.canonical || term;
  const evidence: RequirementMatch["resumeEvidence"] = [];

  let hasDirect = false;
  let hasSynonym = false;
  let hasAcronym = false;
  let hasExperienceBacked = false;
  let hasNegationOnly = false;

  for (const seg of segments) {
    if (isSentenceNegatedForTerm(seg.text, term) || (taxonomy && taxonomy.aliases.some((a) => isSentenceNegatedForTerm(seg.text, a)))) {
      hasNegationOnly = true;
      evidence.push({
        text: seg.text,
        sourceSection: seg.section,
        matchLayer: "contextual",
        isNegatedOrAspirational: true,
      });
      continue;
    }

    if (checkTermInText(term, seg.text)) {
      hasDirect = true;
      if (seg.isExperienceBacked) hasExperienceBacked = true;
      evidence.push({
        text: seg.text,
        sourceSection: seg.section,
        matchLayer: seg.isExperienceBacked ? "experience_evidence" : "exact_normalized",
        isNegatedOrAspirational: false,
      });
      continue;
    }

    if (canonical.toLowerCase() !== term.trim().toLowerCase() && checkTermInText(canonical, seg.text)) {
      hasSynonym = true;
      if (seg.isExperienceBacked) hasExperienceBacked = true;
      evidence.push({
        text: seg.text,
        sourceSection: seg.section,
        matchLayer: "validated_synonym",
        isNegatedOrAspirational: false,
      });
      continue;
    }

    if (taxonomy) {
      const matchedAlias = taxonomy.aliases.find((a) => checkTermInText(a, seg.text));
      if (matchedAlias) {
        hasSynonym = true;
        if (seg.isExperienceBacked) hasExperienceBacked = true;
        evidence.push({
          text: seg.text,
          sourceSection: seg.section,
          matchLayer: "validated_synonym",
          isNegatedOrAspirational: false,
        });
        continue;
      }
      const matchedAcronym = taxonomy.acronyms.find((a) => checkTermInText(a, seg.text));
      if (matchedAcronym) {
        hasAcronym = true;
        if (seg.isExperienceBacked) hasExperienceBacked = true;
        evidence.push({
          text: seg.text,
          sourceSection: seg.section,
          matchLayer: "acronym",
          isNegatedOrAspirational: false,
        });
        continue;
      }
    }

    // Lemmatized match (e.g. "led a team" / "leading" -> "leadership")
    if (canonical.toLowerCase() === "leadership" && /\b(led|leading|mentored|supervised|managed\s+(?:a\s+)?team)\b/i.test(seg.text)) {
      if (seg.isExperienceBacked) hasExperienceBacked = true;
      evidence.push({
        text: seg.text,
        sourceSection: seg.section,
        matchLayer: "contextual",
        isNegatedOrAspirational: false,
      });
      hasSynonym = true;
    }
  }

  const positiveEvidence = evidence.filter((e) => !e.isNegatedOrAspirational);
  if (positiveEvidence.length > 0) {
    if (hasDirect && hasExperienceBacked) {
      return {
        classification: "direct_match",
        confidence: 0.96,
        evidence: positiveEvidence.slice(0, 4),
        explanation: `Direct match for '${canonical}' supported by experience/project evidence.`,
      };
    }
    if ((hasSynonym || hasAcronym) && hasExperienceBacked) {
      return {
        classification: "equivalent_match",
        confidence: 0.92,
        evidence: positiveEvidence.slice(0, 4),
        explanation: `Equivalent match for '${canonical}' via validated ${hasAcronym ? "acronym" : "synonym"} in experience.`,
      };
    }
    if (hasDirect || hasSynonym || hasAcronym) {
      // Mentioned only in skills/summary without experience backing
      return {
        classification: positiveEvidence.some((e) => e.sourceSection === "certifications" || e.sourceSection === "education")
          ? "equivalent_match"
          : "mentioned_without_evidence",
        confidence: 0.72,
        evidence: positiveEvidence.slice(0, 3),
        explanation: `'${canonical}' is listed in ${positiveEvidence[0].sourceSection} without supporting experience bullets.`,
      };
    }
  }

  if (hasNegationOnly) {
    return {
      classification: "missing_evidence",
      confidence: 0.9,
      evidence: evidence.slice(0, 2),
      explanation: `'${term}' appears only in an aspirational or negated context (not established proficiency).`,
    };
  }

  // Check related-but-non-equivalent skills
  for (const rSkill of resumeSkills) {
    if (areRelatedButNonEquivalent(canonical, rSkill)) {
      return {
        classification: "transferable_related",
        confidence: 0.6,
        evidence: [
          {
            text: `Candidate has '${rSkill}' (related to '${canonical}', not equivalent).`,
            sourceSection: "skills",
            matchLayer: "semantic_similarity",
            isNegatedOrAspirational: false,
          },
        ],
        explanation: `Candidate demonstrates '${rSkill}', which is related to '${canonical}' but not an exact equivalent.`,
      };
    }
  }

  return {
    classification: "missing_evidence",
    confidence: 0.85,
    evidence: [],
    explanation: `No verifiable evidence found for '${term}'.`,
  };
}

function matchRequirement(
  req: JobRequirement,
  resume: CanonicalResume,
  segments: { text: string; section: string; isExperienceBacked: boolean }[],
  resumeSkills: string[],
  resumeTokensSet: Set<string>
): RequirementMatch {
  const maxContribution = req.priority === "mandatory" ? 10 : 5;

  // Handle education requirements using structured education levels rather than raw word overlap
  if (req.category === "education" && resume.education.length > 0) {
    const reqNeedsCharter = /\b(chartered\s+accountant|\bca\b|cpa|cfa|ll\.?b|mbbs|\bmd\b)\b/i.test(req.originalText);
    const hasCharter = resume.education.some((e) => e.normalizedLevel === "professional_charter");
    const hasBachelorsOrHigher = resume.education.some((e) =>
      ["bachelors", "masters", "doctorate", "professional_charter"].includes(e.normalizedLevel)
    );
    const reqNeedsMasters = /\b(master|mba|ph\.?d|doctorate)\b/i.test(req.originalText);
    const hasMastersOrHigher = resume.education.some((e) =>
      ["masters", "doctorate", "professional_charter"].includes(e.normalizedLevel)
    );
    const met = reqNeedsCharter ? hasCharter : reqNeedsMasters ? hasMastersOrHigher : hasBachelorsOrHigher;
    if (met) {
      return {
        requirementId: req.id,
        requirement: req,
        classification: "direct_match",
        confidence: 0.92,
        resumeEvidence: resume.education.map((e) => ({
          text: `${e.degree.value} (${e.institution.value})`,
          sourceSection: "education",
          matchLayer: "qualification_verification" as const,
          isNegatedOrAspirational: false,
        })),
        explanation: `Verified education level satisfies '${req.originalText}'.`,
        scoreContribution: maxContribution,
        maxContribution,
      };
    }
  }

  // Handle OR alternatives (e.g., "CA or MBA Finance", "Python or R")
  if (req.logicalOperator === "OR" && req.alternatives.length >= 2) {
    let bestResult: ReturnType<typeof matchSingleTerm> | null = null;
    for (const alt of req.alternatives) {
      const res = matchSingleTerm(alt, segments, resumeSkills);
      if (
        res.classification === "direct_match" ||
        res.classification === "equivalent_match"
      ) {
        bestResult = res;
        break;
      }
      if (!bestResult || res.confidence > bestResult.confidence) {
        bestResult = res;
      }
    }
    if (bestResult) {
      const mult = classificationMultiplier(bestResult.classification);
      return {
        requirementId: req.id,
        requirement: req,
        classification: bestResult.classification,
        confidence: bestResult.confidence,
        resumeEvidence: bestResult.evidence,
        explanation: `OR-requirement (${req.alternatives.join(" OR ")}): ${bestResult.explanation}`,
        scoreContribution: Number((maxContribution * mult).toFixed(2)),
        maxContribution,
      };
    }
  }

  // Try extracting taxonomy + dynamic unseen skills inside the requirement text
  const curatedReqSkills = extractDynamicSkillsFromText(req.originalText);
  const unseenReqSkills = extractUnseenSkillsFromJd(req.originalText).map((u) => u.name);
  let reqSkills = [...new Set([...curatedReqSkills, ...unseenReqSkills])];
  // Avoid penalizing a specific tool requirement (e.g., "Salesforce CRM proficiency") for its generic category ("CRM")
  if (reqSkills.length > 1) {
    const lowerSet = new Set(reqSkills.map((s) => s.toLowerCase()));
    reqSkills = reqSkills.filter((sk) => {
      const l = sk.toLowerCase();
      if (l === "crm" && (lowerSet.has("salesforce") || lowerSet.has("hubspot"))) return false;
      if (l === "erp" && (lowerSet.has("sap") || lowerSet.has("netsuite") || lowerSet.has("oracle"))) return false;
      // Drop unseen multi-word phrase if every component word is already covered by another extracted skill
      if (unseenReqSkills.includes(sk) && curatedReqSkills.some((c) => sk.toLowerCase().includes(c.toLowerCase()) && c.length >= 3)) {
        return false;
      }
      return true;
    });
  }
  if (reqSkills.length > 0) {
    const experiencedSkills: string[] = [];
    const listedOnlySkills: string[] = [];
    const missingSkills: string[] = [];
    const combinedEvidence: RequirementMatch["resumeEvidence"] = [];
    let bestExpClass: MatchClassification = "direct_match";
    let creditSum = 0;

    for (const sk of reqSkills) {
      const res = matchSingleTerm(sk, segments, resumeSkills);
      const literalInReq = checkTermInText(sk, req.originalText);
      const adjustedClass =
        res.classification === "direct_match" && !literalInReq
          ? "equivalent_match"
          : res.classification;
      combinedEvidence.push(...res.evidence);

      if (adjustedClass === "direct_match" || adjustedClass === "equivalent_match" || adjustedClass === "contextually_supported") {
        experiencedSkills.push(sk);
        creditSum += classificationMultiplier(adjustedClass);
        if (adjustedClass === "equivalent_match" && bestExpClass === "direct_match") bestExpClass = "equivalent_match";
      } else if (adjustedClass === "mentioned_without_evidence") {
        listedOnlySkills.push(sk);
        creditSum += classificationMultiplier("mentioned_without_evidence");
      } else if (adjustedClass === "transferable_related") {
        missingSkills.push(sk);
        creditSum += classificationMultiplier("transferable_related");
      } else {
        missingSkills.push(sk);
      }
    }

    const totalRecognized = experiencedSkills.length + listedOnlySkills.length;
    let finalClass: MatchClassification = "missing_evidence";
    if (experiencedSkills.length === reqSkills.length) {
      finalClass = bestExpClass;
    } else if (experiencedSkills.length > 0 || listedOnlySkills.length > 0) {
      finalClass = totalRecognized === reqSkills.length && experiencedSkills.length === 0
        ? "mentioned_without_evidence"
        : "partially_matched";
    }

    const avgMult = reqSkills.length > 0 ? creditSum / reqSkills.length : 0;
    const parts: string[] = [];
    if (experiencedSkills.length > 0) parts.push(`demonstrated in experience/projects: ${experiencedSkills.join(", ")}`);
    if (listedOnlySkills.length > 0) parts.push(`listed in skills only (no hands-on experience bullet): ${listedOnlySkills.join(", ")}`);
    if (missingSkills.length > 0) parts.push(`missing evidence: ${missingSkills.join(", ")}`);

    // Skill-specific experience duration check: N+ years of <Skill> cannot be satisfied by unrelated employment tenure
    const yearsMatch = req.originalText.match(/\b(\d+)\s*\+?\s*(?:years?|yrs?)\b/i);
    if (
      yearsMatch &&
      (finalClass === "direct_match" || finalClass === "equivalent_match") &&
      resume.workExperience.length > 0
    ) {
      const requiredYears = parseInt(yearsMatch[1], 10);
      if (requiredYears >= 2) {
        let skillMonths = 0;
        let hasDatedSkillEntry = false;
        for (const exp of resume.workExperience) {
          const expText = `${exp.role.value} ${exp.bullets.map((b) => b.value).join(" ")}`;
          const usesReqSkill = reqSkills.some((sk) => {
            const entry = findTaxonomyEntry(sk);
            const terms = entry ? [entry.canonical, ...entry.aliases, ...entry.acronyms] : [sk];
            return terms.some((t) => checkTermInText(t, expText));
          });
          if (usesReqSkill) {
            const explicitSkillBulletYears = exp.bullets
              .filter((b) =>
                reqSkills.some((sk) => {
                  const entry = findTaxonomyEntry(sk);
                  const terms = entry ? [entry.canonical, ...entry.aliases, ...entry.acronyms] : [sk];
                  return terms.some((t) => checkTermInText(t, b.value));
                })
              )
              .map((b) => b.value.match(/\((\d+)\s+years?\)/i)?.[1])
              .filter(Boolean)
              .map((y) => parseInt(y as string, 10) * 12);

            if (explicitSkillBulletYears.length > 0) {
              skillMonths += Math.max(...explicitSkillBulletYears);
              hasDatedSkillEntry = true;
            } else if (exp.dates.durationMonths !== null) {
              skillMonths += exp.dates.durationMonths;
              hasDatedSkillEntry = true;
            }
          }
        }
        // Also check if bullets inside the matching role explicitly state a shorter sub-duration like "(1 year)"
        if (hasDatedSkillEntry && skillMonths > 0 && skillMonths < requiredYears * 12 - 6) {
          finalClass = "partially_matched";
          const skillYrs = (skillMonths / 12).toFixed(1);
          return {
            requirementId: req.id,
            requirement: req,
            classification: finalClass,
            confidence: 0.82,
            resumeEvidence: combinedEvidence.slice(0, 6),
            explanation: `Skill-specific duration (${skillYrs} yr(s)) is below the ${requiredYears}+ year requirement despite total employment tenure.`,
            scoreContribution: Number((maxContribution * classificationMultiplier("partially_matched")).toFixed(2)),
            maxContribution,
          };
        }
      }
    }

    return {
      requirementId: req.id,
      requirement: req,
      classification: finalClass,
      confidence: totalRecognized > 0 ? 0.85 : 0.8,
      resumeEvidence: combinedEvidence.slice(0, 6),
      explanation: `Recognized ${totalRecognized}/${reqSkills.length} concept(s) — ${parts.join("; ")}.`,
      scoreContribution: Number((maxContribution * avgMult).toFixed(2)),
      maxContribution,
    };
  }

  // Fallback contextual token overlap for non-taxonomy responsibility/qualification lines
  // Note: semantic/token overlap alone NEVER establishes a mandatory qualification as direct_match!
  const cleanedReqText = req.originalText.replace(/^(?:minimum\s+|at\s+least\s+)?\d+\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience\s+(?:in|with)\s+|in\s+)?/i, "");
  const reqTokens = contentTokens(cleanedReqText);
  if (reqTokens.length > 0) {
    const overlap = reqTokens.filter((t) => resumeTokensSet.has(t));
    const ratio = overlap.length / reqTokens.length;
    if (ratio >= 0.6) {
      return {
        requirementId: req.id,
        requirement: req,
        classification: "contextually_supported",
        confidence: 0.75,
        resumeEvidence: [
          {
            text: `Matched key terms: ${overlap.slice(0, 5).join(", ")}`,
            sourceSection: "experience",
            matchLayer: "contextual",
            isNegatedOrAspirational: false,
          },
        ],
        explanation: `Contextually supported via aligned domain terms (${overlap.slice(0, 4).join(", ")}).`,
        scoreContribution: Number((maxContribution * 0.75).toFixed(2)),
        maxContribution,
      };
    }
    if (ratio >= 0.3) {
      return {
        requirementId: req.id,
        requirement: req,
        classification: "partially_matched",
        confidence: 0.55,
        resumeEvidence: [],
        explanation: `Partial overlap (${overlap.length}/${reqTokens.length} terms); semantic similarity alone does not confirm full qualification.`,
        scoreContribution: Number((maxContribution * 0.35).toFixed(2)),
        maxContribution,
      };
    }
  }

  return {
    requirementId: req.id,
    requirement: req,
    classification: "missing_evidence",
    confidence: 0.8,
    resumeEvidence: [],
    explanation: `No supporting evidence found for requirement: "${req.originalText}".`,
    scoreContribution: 0,
    maxContribution,
  };
}

export function classificationMultiplier(c: MatchClassification): number {
  switch (c) {
    case "direct_match": return 1.0;
    case "equivalent_match": return 1.0; // True equivalent skills receive same credit as exact matches
    case "contextually_supported": return 0.8;
    case "transferable_related": return 0.45;
    case "partially_matched": return 0.4;
    case "mentioned_without_evidence": return 0.3;
    case "uncertain": return 0.0; // Uncertain evidence never satisfies requirements
    case "missing_evidence": return 0;
    case "not_applicable": return 1.0;
  }
}

export function runHybridMatching(
  resume: CanonicalResume,
  jd: StructuredJobDescription
): RequirementMatch[] {
  const segments = collectResumeSentences(resume);
  const resumeSkills = extractDynamicSkillsFromText(resume.rawText);
  const resumeTokensSet = new Set(contentTokens(resume.rawText));

  // Deduplicate requirements by normalizedLabel to prevent double-counting
  const seen = new Set<string>();
  const uniqueReqs: JobRequirement[] = [];
  for (const r of jd.requirements) {
    if (!seen.has(r.normalizedLabel)) {
      seen.add(r.normalizedLabel);
      uniqueReqs.push(r);
    }
  }

  // Also ensure any dynamic JD skills (curated + unseen) not captured as requirement lines are evaluated once
  const jdSkills = extractDynamicSkillsFromText(jd.rawText);
  const unseenSkills = extractUnseenSkillsFromJd(jd.rawText).map((u) => u.name);
  for (const sk of [...jdSkills, ...unseenSkills]) {
    const norm = sk.toLowerCase();
    const alreadyCovered = uniqueReqs.some(
      (r) =>
        r.normalizedLabel.includes(norm) ||
        r.canonicalTerms.some((t) => t.toLowerCase() === norm)
    );
    if (!alreadyCovered) {
      uniqueReqs.push({
        id: `req_dyn_${uniqueReqs.length + 1}`,
        originalText: sk,
        normalizedLabel: norm,
        category: "technical_skill",
        priority: "preferred",
        logicalOperator: "SINGLE",
        alternatives: [],
        canonicalTerms: [sk],
        confidence: 0.82,
      });
    }
  }

  return uniqueReqs.map((req) => matchRequirement(req, resume, segments, resumeSkills, resumeTokensSet));
}
