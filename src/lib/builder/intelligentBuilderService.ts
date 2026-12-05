/**
 * P4E Intelligent Resume Builder Service
 *
 * Unifies CanonicalResumeDocumentV2, Candidate Evidence Graph, Deterministic ATS Engine 2.x,
 * Shared Factual Verifier, Resume Completion Intelligence, Smart Resume Assistant,
 * Master/Version Management, Structured Canonical Diff, and Pre-Export Validation.
 */
import type { CanonicalResumeDocumentV2 } from "./builderSchemaV2";
import { canonicalV2ToLegacyResumeData } from "./builderSchemaV2";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";
import { buildPaginatedDocumentLayout } from "@/lib/export/documentLayoutModel";
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import { parseTextOrBuilderInput } from "@/lib/ats-engine-v2/parsing/textParser";
import { extractCanonicalResume } from "@/lib/ats-engine-v2/extraction/resumeExtractor";
import { buildCandidateEvidenceGraph } from "@/lib/ats-engine-v2/intelligence/candidateEvidenceGraph";
import {
  createImmutableFactSnapshot,
  verifyTailoringSuggestion,
} from "@/lib/ats-engine-v2/tailoring/factualVerifier";

export type CareerProfileLevel =
  | "undergraduate"
  | "mba"
  | "fresher"
  | "internship"
  | "early_career"
  | "experienced"
  | "career_switcher"
  | "manager"
  | "senior_specialist"
  | "executive"
  | "academic";

export const CAREER_PROFILE_LABELS: Record<CareerProfileLevel, string> = {
  undergraduate: "Undergraduate Student",
  mba: "MBA / Postgrad Student",
  fresher: "Fresh Graduate",
  internship: "Internship Applicant",
  early_career: "Early-Career (1–3 yrs)",
  experienced: "Experienced Professional",
  career_switcher: "Career Switcher",
  manager: "People / Program Manager",
  senior_specialist: "Senior Specialist",
  executive: "Executive / Director+",
  academic: "Researcher / Academic",
};

export interface CompletionContributor {
  key: string;
  label: string;
  weight: number;
  earned: number;
  satisfied: boolean;
  reason: string;
}

export interface ResumeCompletionAssessment {
  percentage: number;
  profileLevel: CareerProfileLevel;
  contributors: CompletionContributor[];
  disclaimer: string;
}

export function computeResumeCompletion(
  doc: CanonicalResumeDocumentV2,
  profileLevel: CareerProfileLevel = "early_career"
): ResumeCompletionAssessment {
  const c = doc.content;
  const hasContact = Boolean(c.personal.name.trim() && (c.personal.email.trim() || c.personal.phone.trim()));
  const hasHeadlineOrSummary = Boolean(c.personal.title.trim() || c.summary.trim().length >= 30);
  const hasWork = c.experience.length > 0;
  const hasInternships = c.internships.length > 0;
  const hasProjects = c.projects.length > 0;
  const hasEducation = c.education.length > 0;
  const skillCount = c.skills.reduce((acc, g) => acc + g.items.length, 0);
  const hasSkills = skillCount >= 3;
  const hasLeadershipOrExtra = c.leadership.length > 0 || c.volunteering.length > 0 || c.customSections.length > 0;
  const hasAcademicSignals =
    c.customSections.some((cs) => /publication|research|teaching/i.test(cs.title)) ||
    hasProjects ||
    hasLeadershipOrExtra;
  const allBullets = [
    ...c.experience.flatMap((e) => e.bullets.map((b) => b.text)),
    ...c.internships.flatMap((e) => e.bullets.map((b) => b.text)),
    ...c.projects.flatMap((p) => p.bullets.map((b) => b.text)),
  ].filter((t) => t.trim().length > 0);
  const hasDetailedBullets = allBullets.length >= 2 && allBullets.some((b) => b.split(/\s+/).length >= 6);

  const isStudentOrFresher = ["undergraduate", "mba", "fresher", "internship"].includes(profileLevel);
  const isExecutive = ["manager", "senior_specialist", "executive"].includes(profileLevel);
  const isAcademic = profileLevel === "academic";

  const contributors: CompletionContributor[] = [
    {
      key: "contact",
      label: "Core Contact Information",
      weight: 20,
      earned: hasContact ? 20 : 0,
      satisfied: hasContact,
      reason: hasContact ? "Name and primary contact details are present." : "Add your name and email/phone.",
    },
    {
      key: "summary",
      label: "Professional Headline / Summary",
      weight: 15,
      earned: hasHeadlineOrSummary ? 15 : 0,
      satisfied: hasHeadlineOrSummary,
      reason: hasHeadlineOrSummary ? "Target role or summary is defined." : "Add a concise headline or 2–3 line summary.",
    },
    {
      key: "education",
      label: isExecutive ? "Higher Education / Credentials" : "Academic Qualifications",
      weight: isStudentOrFresher || isAcademic ? 20 : 10,
      earned: hasEducation ? (isStudentOrFresher || isAcademic ? 20 : 10) : 0,
      satisfied: hasEducation,
      reason: hasEducation
        ? `${c.education.length} qualification(s) recorded.`
        : isExecutive
        ? "Optional for senior executives, but degree/credential helps ATS parsing."
        : "Add your degree or current academic program.",
    },
    {
      key: "experience",
      label: isStudentOrFresher
        ? "Internships, Projects, or Work Experience"
        : isAcademic
        ? "Research / Teaching / Appointments"
        : "Work Experience",
      weight: isStudentOrFresher ? 20 : 30,
      earned: (isStudentOrFresher ? hasWork || hasInternships || hasProjects : isAcademic ? hasWork || hasAcademicSignals : hasWork)
        ? isStudentOrFresher
          ? 20
          : 30
        : 0,
      satisfied: isStudentOrFresher ? hasWork || hasInternships || hasProjects : isAcademic ? hasWork || hasAcademicSignals : hasWork,
      reason: isStudentOrFresher
        ? "Freshers and students are not penalized for lacking full-time roles when internships or projects are present."
        : "Record relevant roles and measurable responsibilities.",
    },
    {
      key: "bullets",
      label: "Actionable Achievement / Responsibility Bullets",
      weight: 15,
      earned: hasDetailedBullets ? 15 : allBullets.length > 0 ? 8 : 0,
      satisfied: hasDetailedBullets,
      reason: hasDetailedBullets
        ? `${allBullets.length} substantive bullet(s) present.`
        : "Expand bullets with specific scope, tools, or outcomes.",
    },
    {
      key: "skills",
      label: "Core Skills & Competencies",
      weight: isStudentOrFresher || isAcademic ? 10 : 15,
      earned: hasSkills ? (isStudentOrFresher || isAcademic ? 10 : 15) : skillCount > 0 ? 5 : 0,
      satisfied: hasSkills,
      reason: hasSkills ? `${skillCount} skills listed.` : "List at least 3 relevant skills.",
    },
  ];

  const totalWeight = contributors.reduce((s, x) => s + x.weight, 0);
  const totalEarned = contributors.reduce((s, x) => s + x.earned, 0);
  const percentage = totalWeight > 0 ? Math.min(100, Math.round((totalEarned / totalWeight) * 100)) : 0;

  return {
    percentage,
    profileLevel,
    contributors,
    disclaimer:
      "Profile completeness measures structural resume coverage for your selected career stage, not hiring probability.",
  };
}

export type AssistantSeverity =
  | "critical_document"
  | "mandatory_requirement"
  | "evidence_confirmation"
  | "high_impact_content"
  | "writing_improvement"
  | "optional_enhancement";

export interface SmartAssistantItem {
  id: string;
  severity: AssistantSeverity;
  severityLabel: string;
  title: string;
  explanation: string;
  sectionTarget: string;
}

const WEAK_VERB_RE = /^(helped|assisted|worked on|responsible for|did|handled|involved in)\b/i;

export function generateSmartAssistantReport(
  doc: CanonicalResumeDocumentV2,
  atsResult?: AtsEngineV2Result | null,
  preExport?: PreExportChecklistResult | null
): { items: SmartAssistantItem[]; isAllClear: boolean } {
  const items: SmartAssistantItem[] = [];
  const c = doc.content;

  if (!c.personal.name.trim() || !c.personal.email.trim()) {
    items.push({
      id: "ast_contact_missing",
      severity: "critical_document",
      severityLabel: "Critical Document Issue",
      title: "Missing essential contact details",
      explanation: "Add both full name and email address so recruiters and ATS parsers can identify you.",
      sectionTarget: "basics",
    });
  }

  if (preExport?.issues.some((i) => i.severity === "critical")) {
    const crit = preExport.issues.find((i) => i.severity === "critical")!;
    items.push({
      id: "ast_export_crit",
      severity: "critical_document",
      severityLabel: "Critical Document Issue",
      title: crit.title,
      explanation: crit.detail,
      sectionTarget: "basics",
    });
  }

  if (atsResult?.missingMandatoryRequirements?.length) {
    items.push({
      id: "ast_mandatory_reqs",
      severity: "mandatory_requirement",
      severityLabel: "Mandatory Job Requirement",
      title: `${atsResult.missingMandatoryRequirements.length} mandatory job requirement(s) lack resume evidence`,
      explanation: `Missing evidence for: ${atsResult.missingMandatoryRequirements
        .slice(0, 3)
        .map((m) => m.requirement.text)
        .join("; ")}. Only add if genuinely backed by your experience.`,
      sectionTarget: "experience",
    });
  }

  // Check weak action verbs across bullets
  const weakBullets = [
    ...c.experience.flatMap((e) => e.bullets),
    ...c.internships.flatMap((e) => e.bullets),
  ].filter((b) => WEAK_VERB_RE.test(b.text.trim()));

  if (weakBullets.length > 0) {
    items.push({
      id: "ast_weak_verbs",
      severity: "writing_improvement",
      severityLabel: "Writing Improvement",
      title: `${weakBullets.length} bullet(s) start with passive or weak phrasing`,
      explanation: `Example: "${weakBullets[0].text.slice(0, 80)}". Use contextual AI writing or Achievement Discovery to clarify your specific contribution.`,
      sectionTarget: "experience",
    });
  }

  // Check repetitive starting verbs
  const starters = [
    ...c.experience.flatMap((e) => e.bullets),
    ...c.internships.flatMap((e) => e.bullets),
  ]
    .map((b) => b.text.trim().split(/\s+/)[0]?.toLowerCase())
    .filter(Boolean);
  const verbCounts = new Map<string, number>();
  starters.forEach((v) => verbCounts.set(v, (verbCounts.get(v) || 0) + 1));
  const repeated = [...verbCounts.entries()].find(([, cnt]) => cnt >= 3);
  if (repeated) {
    items.push({
      id: "ast_repetitive_verbs",
      severity: "writing_improvement",
      severityLabel: "Writing Improvement",
      title: `Repetitive bullet opener ("${repeated[0]}" used ${repeated[1]} times)`,
      explanation: "Vary action verbs across experience bullets for stronger readability.",
      sectionTarget: "experience",
    });
  }

  if (!c.summary.trim()) {
    items.push({
      id: "ast_summary_empty",
      severity: "high_impact_content",
      severityLabel: "High-Impact Content Improvement",
      title: "Add a targeted professional summary",
      explanation: "A 2–3 sentence summary helps frame your domain focus and target role immediately.",
      sectionTarget: "summary",
    });
  }

  if (!c.personal.linkedin.trim()) {
    items.push({
      id: "ast_linkedin_opt",
      severity: "optional_enhancement",
      severityLabel: "Optional Enhancement",
      title: "LinkedIn profile link not set",
      explanation: "Adding a LinkedIn URL makes recruiter verification faster when applicable.",
      sectionTarget: "basics",
    });
  }

  return { items, isAllClear: items.length === 0 };
}

export interface PreExportIssue {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
}

export interface PreExportChecklistResult {
  passedCritical: boolean;
  pageCount: number;
  issues: PreExportIssue[];
}

export function runPreExportChecklist(
  doc: CanonicalResumeDocumentV2,
  legacyData: ResumeData,
  templateId: TemplateId
): PreExportChecklistResult {
  const issues: PreExportIssue[] = [];
  const p = doc.content.personal;

  if (!p.name.trim()) {
    issues.push({ id: "pe_name", severity: "critical", title: "Candidate name is empty", detail: "Enter your full name before exporting." });
  }
  if (!p.email.trim() && !p.phone.trim()) {
    issues.push({ id: "pe_contact", severity: "critical", title: "No email or phone number", detail: "Provide at least one contact method." });
  }
  if (p.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) {
    issues.push({ id: "pe_email_fmt", severity: "warning", title: "Email format looks unusual", detail: `"${p.email}" may not parse cleanly.` });
  }
  const emptyCustom = doc.content.customSections.filter((cs) => cs.items.every((i) => !i.text.trim()));
  if (emptyCustom.length > 0) {
    issues.push({
      id: "pe_empty_custom",
      severity: "info",
      title: `${emptyCustom.length} empty custom section(s) skipped in export`,
      detail: "Empty section headings are automatically omitted during PDF/DOCX export.",
    });
  }

  const layout = buildPaginatedDocumentLayout(legacyData, templateId, {
    paperSize: doc.presentation.pageSize || "A4",
  });
  if (layout.pages.length > 3) {
    issues.push({
      id: "pe_long_pages",
      severity: "warning",
      title: `Document spans ${layout.pages.length} pages`,
      detail: "Consider tightening spacing or trimming older bullets if targeting a 1–2 page resume.",
    });
  }

  return {
    passedCritical: !issues.some((i) => i.severity === "critical"),
    pageCount: layout.pages.length,
    issues,
  };
}

export interface ResumeVersionRecord {
  id: string;
  name: string;
  isMaster: boolean;
  templateId: TemplateId;
  targetJd: string;
  document: CanonicalResumeDocumentV2;
  lastScores?: {
    jobCompatibility: number | null;
    atsReadiness: number;
    recruiterQuality: number;
  };
  updatedAt: string;
  storageMode: "local";
}

export interface StructuredDiffChange {
  kind: "added" | "removed" | "modified" | "presentation";
  category: string;
  label: string;
  before?: string;
  after?: string;
}

export function compareCanonicalVersions(
  baseDoc: CanonicalResumeDocumentV2,
  targetDoc: CanonicalResumeDocumentV2
): { factualChanges: StructuredDiffChange[]; presentationChanges: StructuredDiffChange[] } {
  const factualChanges: StructuredDiffChange[] = [];
  const presentationChanges: StructuredDiffChange[] = [];

  if (baseDoc.content.personal.name !== targetDoc.content.personal.name) {
    factualChanges.push({
      kind: "modified",
      category: "Personal",
      label: "Candidate Name",
      before: baseDoc.content.personal.name,
      after: targetDoc.content.personal.name,
    });
  }
  if (baseDoc.content.summary !== targetDoc.content.summary) {
    factualChanges.push({
      kind: "modified",
      category: "Summary",
      label: "Professional Summary",
      before: baseDoc.content.summary,
      after: targetDoc.content.summary,
    });
  }

  const compareEntries = (
    cat: string,
    baseList: Array<{ id: string; label: string; bullets?: string[] }>,
    targetList: Array<{ id: string; label: string; bullets?: string[] }>
  ) => {
    const baseById = new Map(baseList.map((x) => [x.id, x]));
    const targetById = new Map(targetList.map((x) => [x.id, x]));
    for (const t of targetList) {
      const b = baseById.get(t.id);
      if (!b) {
        factualChanges.push({ kind: "added", category: cat, label: t.label, after: t.label });
      } else if (b.label !== t.label || JSON.stringify(b.bullets || []) !== JSON.stringify(t.bullets || [])) {
        factualChanges.push({
          kind: "modified",
          category: cat,
          label: t.label,
          before: [b.label, ...(b.bullets || [])].join(" | "),
          after: [t.label, ...(t.bullets || [])].join(" | "),
        });
      }
    }
    for (const b of baseList) {
      if (!targetById.has(b.id)) {
        factualChanges.push({ kind: "removed", category: cat, label: b.label, before: b.label });
      }
    }
  };

  compareEntries(
    "Experience",
    [...baseDoc.content.experience, ...baseDoc.content.internships].map((e) => ({
      id: e.id,
      label: `${e.role} @ ${e.company}`,
      bullets: e.bullets.map((b) => b.text),
    })),
    [...targetDoc.content.experience, ...targetDoc.content.internships].map((e) => ({
      id: e.id,
      label: `${e.role} @ ${e.company}`,
      bullets: e.bullets.map((b) => b.text),
    }))
  );

  compareEntries(
    "Education",
    baseDoc.content.education.map((e) => ({ id: e.id, label: `${e.degree} — ${e.school} (${e.gpa})` })),
    targetDoc.content.education.map((e) => ({ id: e.id, label: `${e.degree} — ${e.school} (${e.gpa})` }))
  );

  const baseSkills = baseDoc.content.skills.flatMap((g) => g.items.map((i) => i.name));
  const targetSkills = targetDoc.content.skills.flatMap((g) => g.items.map((i) => i.name));
  if (JSON.stringify(baseSkills) !== JSON.stringify(targetSkills)) {
    factualChanges.push({
      kind: "modified",
      category: "Skills",
      label: "Skill Set",
      before: baseSkills.join(", "),
      after: targetSkills.join(", "),
    });
  }

  if (baseDoc.presentation.templateId !== targetDoc.presentation.templateId) {
    presentationChanges.push({
      kind: "presentation",
      category: "Presentation",
      label: "Template",
      before: baseDoc.presentation.templateId,
      after: targetDoc.presentation.templateId,
    });
  }
  if (JSON.stringify(baseDoc.presentation.sectionOrder) !== JSON.stringify(targetDoc.presentation.sectionOrder)) {
    presentationChanges.push({
      kind: "presentation",
      category: "Presentation",
      label: "Section Order",
      before: baseDoc.presentation.sectionOrder.join(" → "),
      after: targetDoc.presentation.sectionOrder.join(" → "),
    });
  }

  return { factualChanges, presentationChanges };
}

export function computeCanonicalContentHash(doc: CanonicalResumeDocumentV2): string {
  const payload = JSON.stringify({
    personal: doc.content.personal,
    summary: doc.content.summary,
    experience: doc.content.experience,
    internships: doc.content.internships,
    education: doc.content.education,
    skills: doc.content.skills,
    projects: doc.content.projects,
    certifications: doc.content.certifications,
    leadership: doc.content.leadership,
    customSections: doc.content.customSections,
  });
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export function verifyEditedTextAgainstResume(params: {
  editedText: string;
  originalText: string;
  fullResumeContext: string;
  userConfirmedFacts?: string[];
}): { supported: boolean; reason: string } {
  const doc = parseTextOrBuilderInput({ kind: "text", text: params.fullResumeContext || params.originalText });
  const resume = extractCanonicalResume(doc);
  const graph = buildCandidateEvidenceGraph(resume, null, []);
  const snapshot = createImmutableFactSnapshot(resume, graph);
  const res = verifyTailoringSuggestion(
    snapshot,
    params.originalText,
    params.editedText,
    params.fullResumeContext,
    params.userConfirmedFacts || []
  );
  const isSupported =
    res.violations.length === 0 &&
    res.status !== "rejected_unsupported" &&
    res.status !== "requires_confirmation";
  return {
    supported: isSupported,
    reason: res.violations.map((v) => v.detail || v.type).join("; ") || (isSupported ? "Verified" : `Status: ${res.status}`),
  };
}

export function buildCrossToolResumeSnapshot(
  doc: CanonicalResumeDocumentV2,
  versionName: string,
  targetJd: string
) {
  const legacy = canonicalV2ToLegacyResumeData(doc);
  return {
    documentId: doc.documentId,
    resumeVersionId: doc.resumeVersionId,
    versionName,
    contentHash: computeCanonicalContentHash(doc),
    templateId: doc.presentation.templateId,
    targetJd,
    legacyData: legacy,
    canonicalDoc: doc,
    updatedAt: new Date().toISOString(),
  };
}
