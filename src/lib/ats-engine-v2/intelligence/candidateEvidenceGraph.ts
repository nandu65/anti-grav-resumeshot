import type { CanonicalResume, SourceLocation } from "../types/canonical.ts";
import type { StructuredJobDescription } from "../types/jobDescription.ts";
import type { RequirementMatch } from "../types/analysis.ts";
import { extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";

export type EvidenceNodeType =
  | "candidate"
  | "employment"
  | "employer"
  | "job_title"
  | "responsibility"
  | "achievement"
  | "skill"
  | "tool"
  | "project"
  | "education"
  | "certification"
  | "industry"
  | "period"
  | "requirement";

export type EvidenceEdgeType =
  | "WORKED_AT"
  | "HELD_TITLE"
  | "DURING_PERIOD"
  | "PERFORMED_RESPONSIBILITY"
  | "ACHIEVED_OUTCOME"
  | "USED_SKILL"
  | "USES_TOOL"
  | "BUILT_PROJECT"
  | "EARNED_EDUCATION"
  | "HOLDS_CERTIFICATION"
  | "IN_INDUSTRY"
  | "SUPPORTS_REQUIREMENT"
  | "DEMONSTRATES_LEADERSHIP";

export interface EvidenceGraphNode {
  id: string;
  type: EvidenceNodeType;
  label: string;
  sourceSection: string;
  confidence: number;
  isInferred: boolean;
}

export interface EvidenceGraphEdge {
  from: string;
  to: string;
  relation: EvidenceEdgeType;
  evidenceExcerpt: string;
}

export type ResumeFactCategory =
  | "responsibility"
  | "achievement"
  | "leadership"
  | "decision_making"
  | "process_improvement"
  | "financial_outcome"
  | "operational_outcome"
  | "tool"
  | "skill"
  | "education"
  | "certification";

export interface ExtractedResumeFact {
  factId: string;
  originalExcerpt: string;
  sourceSection: string;
  sourceLocation?: SourceLocation;
  normalizedFact: string;
  classification: ResumeFactCategory;
  confidence: number;
  isInferred: boolean;
}

export interface CandidateEvidenceGraph {
  candidateId: string;
  facts: ExtractedResumeFact[];
  nodes: EvidenceGraphNode[];
  edges: EvidenceGraphEdge[];
  summaryStats: {
    totalNodes: number;
    totalEdges: number;
    leadershipFactCount: number;
    outcomeFactCount: number;
    processImprovementCount: number;
  };
}

const LEADERSHIP_RE = /\b(led|managed|supervised|mentored|directed|headed|coordinated|trained|coached)\b/i;
const DECISION_RE = /\b(owned|architected|designed|established|decided|defined|governed|approved|negotiated)\b/i;
const PROCESS_RE = /\b(automated|streamlined|standardized|redesigned|optimized|migrated|reduced\s+cycle|cut\s+deployment)\b/i;
const FINANCIAL_OUTCOME_RE = /(?:[$₹€£]\s*\d|arr\b|revenue|cost|budget|p&l|margin|savings|ebitda|revpar)/i;
const OPERATIONAL_OUTCOME_RE = /\b(\d+%|\d+[kmb]\+|zero\s+downtime|sla|latency|uptime|ppm|otif|throughput)\b/i;

function classifyBulletFact(text: string): ResumeFactCategory {
  if (FINANCIAL_OUTCOME_RE.test(text)) return "financial_outcome";
  if (OPERATIONAL_OUTCOME_RE.test(text)) return "operational_outcome";
  if (LEADERSHIP_RE.test(text)) return "leadership";
  if (PROCESS_RE.test(text)) return "process_improvement";
  if (DECISION_RE.test(text)) return "decision_making";
  return "responsibility";
}

export function buildCandidateEvidenceGraph(
  resume: CanonicalResume,
  jd: StructuredJobDescription | null,
  matches: RequirementMatch[]
): CandidateEvidenceGraph {
  const nodes: EvidenceGraphNode[] = [];
  const edges: EvidenceGraphEdge[] = [];
  const facts: ExtractedResumeFact[] = [];
  const nodeIds = new Set<string>();

  const addNode = (node: EvidenceGraphNode) => {
    if (!nodeIds.has(node.id)) {
      nodeIds.add(node.id);
      nodes.push(node);
    }
  };

  let factCounter = 1;
  const candidateNodeId = "cand_root";
  addNode({
    id: candidateNodeId,
    type: "candidate",
    label: resume.contact.name?.value || "Candidate",
    sourceSection: "contact",
    confidence: resume.contact.name?.confidence ?? 0.5,
    isInferred: false,
  });

  if (jd?.industry && jd.industry !== "General") {
    const indId = `ind_${jd.industry.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    addNode({ id: indId, type: "industry", label: jd.industry, sourceSection: "jd", confidence: 0.85, isInferred: true });
  }

  for (const exp of [...resume.workExperience, ...resume.internshipExperience]) {
    const empNodeId = `emp_${exp.id}`;
    const employerId = `org_${exp.company.normalizedValue.replace(/[^a-z0-9]+/g, "_") || exp.id}`;
    const titleId = `title_${exp.role.normalizedValue.replace(/[^a-z0-9]+/g, "_") || exp.id}`;
    const periodId = `period_${exp.id}`;

    addNode({ id: empNodeId, type: "employment", label: `${exp.role.value} @ ${exp.company.value}`, sourceSection: "experience", confidence: exp.confidence, isInferred: false });
    addNode({ id: employerId, type: "employer", label: exp.company.value, sourceSection: "experience", confidence: exp.company.confidence, isInferred: false });
    addNode({ id: titleId, type: "job_title", label: exp.role.value, sourceSection: "experience", confidence: exp.role.confidence, isInferred: false });
    addNode({
      id: periodId,
      type: "period",
      label: `${exp.dates.rawStart} - ${exp.dates.rawEnd}`,
      sourceSection: "experience",
      confidence: exp.dates.confidence,
      isInferred: false,
    });

    edges.push(
      { from: empNodeId, to: employerId, relation: "WORKED_AT", evidenceExcerpt: exp.company.originalText },
      { from: empNodeId, to: titleId, relation: "HELD_TITLE", evidenceExcerpt: exp.role.originalText },
      { from: empNodeId, to: periodId, relation: "DURING_PERIOD", evidenceExcerpt: `${exp.dates.rawStart} - ${exp.dates.rawEnd}` }
    );

    for (const b of exp.bullets) {
      const cat = classifyBulletFact(b.value);
      const factId = `fact_${factCounter++}`;
      facts.push({
        factId,
        originalExcerpt: b.originalText,
        sourceSection: b.sourceSection,
        sourceLocation: b.sourceLocation,
        normalizedFact: b.normalizedValue,
        classification: cat,
        confidence: b.confidence,
        isInferred: b.isInferred,
      });

      const nodeType: EvidenceNodeType =
        cat === "financial_outcome" || cat === "operational_outcome" ? "achievement" : "responsibility";
      addNode({ id: factId, type: nodeType, label: b.value.slice(0, 120), sourceSection: b.sourceSection, confidence: b.confidence, isInferred: false });
      edges.push({
        from: empNodeId,
        to: factId,
        relation: nodeType === "achievement" ? "ACHIEVED_OUTCOME" : "PERFORMED_RESPONSIBILITY",
        evidenceExcerpt: b.originalText,
      });
      if (cat === "leadership") {
        edges.push({
          from: empNodeId,
          to: factId,
          relation: "DEMONSTRATES_LEADERSHIP",
          evidenceExcerpt: b.originalText,
        });
      }

      const bulletSkills = extractDynamicSkillsFromText(b.value);
      for (const sk of bulletSkills) {
        const skId = `skill_${sk.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
        addNode({ id: skId, type: "skill", label: sk, sourceSection: b.sourceSection, confidence: 0.9, isInferred: false });
        edges.push({ from: factId, to: skId, relation: "USED_SKILL", evidenceExcerpt: b.originalText });
      }
    }
  }

  for (const proj of resume.projects) {
    const pId = `proj_${proj.id}`;
    addNode({ id: pId, type: "project", label: proj.name.value, sourceSection: "projects", confidence: proj.name.confidence, isInferred: false });
    edges.push({ from: candidateNodeId, to: pId, relation: "BUILT_PROJECT", evidenceExcerpt: proj.name.originalText });
  }

  for (const edu of resume.education) {
    const eId = `edu_${edu.id}`;
    addNode({ id: eId, type: "education", label: `${edu.degree.value} (${edu.institution.value})`, sourceSection: "education", confidence: edu.confidence, isInferred: false });
    edges.push({ from: candidateNodeId, to: eId, relation: "EARNED_EDUCATION", evidenceExcerpt: edu.degree.originalText });
  }

  for (const cert of [...resume.certifications, ...resume.professionalLicenses]) {
    const cId = `cert_${cert.id}`;
    addNode({ id: cId, type: "certification", label: cert.name.value, sourceSection: "certifications", confidence: cert.name.confidence, isInferred: false });
    edges.push({ from: candidateNodeId, to: cId, relation: "HOLDS_CERTIFICATION", evidenceExcerpt: cert.name.originalText });
  }

  for (const m of matches) {
    const rId = `req_${m.requirementId}`;
    addNode({ id: rId, type: "requirement", label: m.requirement.originalText, sourceSection: "jd", confidence: m.confidence, isInferred: false });
    if (
      m.classification === "direct_match" ||
      m.classification === "equivalent_match" ||
      m.classification === "contextually_supported"
    ) {
      const topEv = m.resumeEvidence[0];
      const matchingFact = topEv ? facts.find((f) => f.originalExcerpt === topEv.text) : undefined;
      edges.push({
        from: matchingFact ? matchingFact.factId : candidateNodeId,
        to: rId,
        relation: "SUPPORTS_REQUIREMENT",
        evidenceExcerpt: topEv?.text || m.explanation,
      });
    }
  }

  return {
    candidateId: candidateNodeId,
    facts,
    nodes,
    edges,
    summaryStats: {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      leadershipFactCount: facts.filter((f) => f.classification === "leadership").length,
      outcomeFactCount: facts.filter((f) => f.classification === "financial_outcome" || f.classification === "operational_outcome").length,
      processImprovementCount: facts.filter((f) => f.classification === "process_improvement").length,
    },
  };
}
