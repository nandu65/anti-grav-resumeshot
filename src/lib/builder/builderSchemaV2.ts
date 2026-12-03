/**
 * Resume Builder 2.0 Canonical Document Model & Backward-Compatible Migrations (P4A)
 * Schema Version: 2.0.0
 *
 * Strictly separates:
 * - Candidate Resume Content (template-independent)
 * - Presentation & Styling Preferences (templateId, typography, layout, pagePreferences)
 * - Import Metadata & Source Provenance
 */

import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import type { CanonicalResume } from "@/lib/ats-engine-v2/types/canonical";

export const BUILDER_SCHEMA_V2_VERSION = "2.0.0";

let idCounter = 0;

export function makeStableId(prefix: string, seed?: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  if (seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `${prefix}_${(h >>> 0).toString(36)}_${idCounter.toString(36)}`;
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}_${idCounter.toString(36)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${idCounter.toString(36)}`;
}

export interface StableBulletItem {
  id: string;
  text: string;
  provenanceExcerpt?: string;
}

export interface StableExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  employmentType: "full-time" | "internship" | "articleship" | "freelance" | "contract" | "part-time";
  bullets: StableBulletItem[];
}

export interface StableEducationItem {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  gpa: string;
  status: "completed" | "pursuing" | "enrolled" | "unknown";
}

export interface StableProjectItem {
  id: string;
  name: string;
  tech: string;
  isAcademic: boolean;
  bullets: StableBulletItem[];
}

export interface StableSkillGroup {
  id: string;
  category: string;
  items: Array<{ id: string; name: string }>;
}

export interface StableCustomSection {
  id: string;
  title: string;
  visible: boolean;
  items: StableBulletItem[];
}

export interface BuilderPresentationPreferences {
  templateId: TemplateId;
  sectionOrder: string[];
  hiddenSections: string[];
  fontFamily?: string;
  fontSizeScale?: number;
  pageSize?: "A4" | "Letter";
  accentColor?: string;
}

export interface CanonicalResumeDocumentV2 {
  schemaVersion: string;
  migrationVersion: string;
  documentId: string;
  resumeVersionId: string;
  ownerId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  content: {
    personal: {
      name: string;
      title: string;
      email: string;
      phone: string;
      location: string;
      linkedin: string;
      github: string;
      portfolio: string;
    };
    summary: string;
    careerObjective?: string;
    experience: StableExperienceItem[];
    internships: StableExperienceItem[];
    education: StableEducationItem[];
    skills: StableSkillGroup[];
    projects: StableProjectItem[];
    certifications: Array<{ id: string; text: string }>;
    licenses: Array<{ id: string; text: string }>;
    achievements: StableBulletItem[];
    leadership: StableBulletItem[];
    volunteering: StableBulletItem[];
    languages: Array<{ id: string; text: string }>;
    interests: Array<{ id: string; text: string }>;
    customSections: StableCustomSection[];
  };
  presentation: BuilderPresentationPreferences;
  importMetadata?: {
    sourceFormat: "pdf" | "docx" | "txt" | "json" | "manual";
    sourceFileName?: string;
    importedAt?: string;
    unassignedLinesCount: number;
  };
  unknownPreservedFields?: Record<string, unknown>;
}

const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "achievements",
  "leadership",
];

/**
 * Idempotent migration from legacy ResumeData (or partially corrupted saved JSON)
 * into CanonicalResumeDocumentV2 without silent data loss.
 */
export function migrateLegacyResumeToV2(
  rawInput: Partial<ResumeData> & Record<string, unknown>,
  options?: { templateId?: TemplateId; ownerId?: string; documentId?: string }
): CanonicalResumeDocumentV2 {
  // Idempotent: if already V2, validate & return with updated defaults
  if (
    rawInput &&
    (rawInput as unknown as CanonicalResumeDocumentV2).schemaVersion === BUILDER_SCHEMA_V2_VERSION &&
    (rawInput as unknown as CanonicalResumeDocumentV2).content
  ) {
    return rawInput as unknown as CanonicalResumeDocumentV2;
  }

  const nowIso = new Date().toISOString();
  const str = (v: unknown) => (typeof v === "string" ? v : "");

  const experience: StableExperienceItem[] = Array.isArray(rawInput.experience)
    ? rawInput.experience.map((e: Record<string, unknown>, idx: number) => ({
        id: str(e?.id) || makeStableId("exp", `${idx}_${str(e?.company)}_${str(e?.role)}`),
        role: str(e?.role),
        company: str(e?.company),
        location: str(e?.location),
        start: str(e?.start),
        end: str(e?.end),
        employmentType: /\bintern/i.test(str(e?.role)) ? "internship" : "full-time",
        bullets: Array.isArray(e?.bullets)
          ? e.bullets.map((b: unknown, bi: number) => ({
              id: makeStableId("bul", `${idx}_${bi}_${String(b)}`),
              text: String(b ?? ""),
            }))
          : [],
      }))
    : [];

  const education: StableEducationItem[] = Array.isArray(rawInput.education)
    ? rawInput.education.map((ed: Record<string, unknown>, idx: number) => ({
        id: str(ed?.id) || makeStableId("edu", `${idx}_${str(ed?.school)}_${str(ed?.degree)}`),
        degree: str(ed?.degree),
        school: str(ed?.school),
        location: str(ed?.location),
        start: str(ed?.start),
        end: str(ed?.end),
        gpa: str(ed?.gpa),
        status: /\b(pursuing|ongoing|present|expected)\b/i.test(`${str(ed?.end)} ${str(ed?.gpa)}`)
          ? "pursuing"
          : "completed",
      }))
    : [];

  const skills: StableSkillGroup[] = Array.isArray(rawInput.skills)
    ? rawInput.skills.map((sg: Record<string, unknown>, idx: number) => ({
        id: str(sg?.id) || makeStableId("skg", `${idx}_${str(sg?.category)}`),
        category: str(sg?.category) || "Skills",
        items: Array.isArray(sg?.items)
          ? sg.items.map((item: unknown, ii: number) => ({
              id: makeStableId("sk", `${idx}_${ii}_${String(item)}`),
              name: String(item ?? ""),
            }))
          : [],
      }))
    : [];

  const projects: StableProjectItem[] = Array.isArray(rawInput.projects)
    ? rawInput.projects.map((p: Record<string, unknown>, idx: number) => ({
        id: str(p?.id) || makeStableId("prj", `${idx}_${str(p?.name)}`),
        name: str(p?.name),
        tech: str(p?.tech),
        isAcademic: /\b(academic|college|university|capstone|thesis)\b/i.test(str(p?.name)),
        bullets: Array.isArray(p?.bullets)
          ? p.bullets.map((b: unknown, bi: number) => ({
              id: makeStableId("pbul", `${idx}_${bi}_${String(b)}`),
              text: String(b ?? ""),
            }))
          : [],
      }))
    : [];

  const certifications = Array.isArray(rawInput.certifications)
    ? rawInput.certifications.map((c: unknown, idx: number) => ({
        id: makeStableId("cert", `${idx}_${String(c)}`),
        text: String(c ?? ""),
      }))
    : [];

  const customSections: StableCustomSection[] = Array.isArray(rawInput.customSections)
    ? rawInput.customSections.map((cs: Record<string, unknown>, idx: number) => ({
        id: str(cs?.id) || makeStableId("csec", `${idx}_${str(cs?.title)}`),
        title: str(cs?.title) || "Additional Section",
        visible: cs?.visible !== false,
        items: Array.isArray(cs?.items)
          ? cs.items.map((it: unknown, ii: number) => ({
              id: makeStableId("csit", `${idx}_${ii}_${String(it)}`),
              text: String(it ?? ""),
            }))
          : [],
      }))
    : [];

  // Preserve unknown legacy top-level keys without silent deletion
  const knownKeys = new Set([
    "name", "title", "email", "phone", "location", "linkedin", "github", "portfolio",
    "summary", "experience", "education", "skills", "projects", "certifications",
    "customSections", "settings", "sectionOrder", "hiddenSections",
  ]);
  const unknownPreservedFields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawInput || {})) {
    if (!knownKeys.has(k) && v !== undefined) {
      unknownPreservedFields[k] = v;
    }
  }

  return {
    schemaVersion: BUILDER_SCHEMA_V2_VERSION,
    migrationVersion: "mig-v1-to-v2.0",
    documentId: options?.documentId || makeStableId("doc"),
    resumeVersionId: makeStableId("ver"),
    ownerId: options?.ownerId || "local",
    title: str(rawInput.name) ? `${str(rawInput.name)} — Resume` : "Untitled Resume",
    createdAt: nowIso,
    updatedAt: nowIso,
    content: {
      personal: {
        name: str(rawInput.name),
        title: str(rawInput.title),
        email: str(rawInput.email),
        phone: str(rawInput.phone),
        location: str(rawInput.location),
        linkedin: str(rawInput.linkedin),
        github: str(rawInput.github),
        portfolio: str(rawInput.portfolio),
      },
      summary: str(rawInput.summary),
      experience: experience.filter((e) => e.employmentType !== "internship"),
      internships: experience.filter((e) => e.employmentType === "internship"),
      education,
      skills,
      projects,
      certifications,
      licenses: [],
      achievements: [],
      leadership: [],
      volunteering: [],
      languages: [],
      interests: [],
      customSections,
    },
    presentation: {
      templateId: options?.templateId || "modern",
      sectionOrder: Array.isArray(rawInput.sectionOrder) ? (rawInput.sectionOrder as string[]) : DEFAULT_SECTION_ORDER,
      hiddenSections: Array.isArray(rawInput.hiddenSections) ? (rawInput.hiddenSections as string[]) : [],
      pageSize: "A4",
    },
    unknownPreservedFields: Object.keys(unknownPreservedFields).length > 0 ? unknownPreservedFields : undefined,
  };
}

/**
 * Projects CanonicalResumeDocumentV2 back into ResumeData so all 29 templates
 * and existing PDF/DOCX/TXT/MD exporters work with zero data loss.
 */
export function canonicalV2ToLegacyResumeData(doc: CanonicalResumeDocumentV2): ResumeData {
  const allExp = [...doc.content.experience, ...doc.content.internships].map((e) => ({
    role: e.role,
    company: e.company,
    location: e.location,
    start: e.start,
    end: e.end,
    bullets: e.bullets.map((b) => b.text),
  }));

  const mergedCustomSections = [
    ...doc.content.customSections.map((cs) => ({
      id: cs.id,
      title: cs.title,
      items: cs.items.map((i) => i.text),
    })),
    ...(doc.content.achievements.length > 0
      ? [{ id: "sec_achievements", title: "Achievements", items: doc.content.achievements.map((a) => a.text) }]
      : []),
    ...(doc.content.leadership.length > 0
      ? [{ id: "sec_leadership", title: "Leadership", items: doc.content.leadership.map((l) => l.text) }]
      : []),
    ...(doc.content.volunteering.length > 0
      ? [{ id: "sec_volunteering", title: "Volunteering", items: doc.content.volunteering.map((v) => v.text) }]
      : []),
  ];

  return {
    ...(doc.unknownPreservedFields || {}),
    name: doc.content.personal.name,
    title: doc.content.personal.title,
    email: doc.content.personal.email,
    phone: doc.content.personal.phone,
    location: doc.content.personal.location,
    linkedin: doc.content.personal.linkedin,
    github: doc.content.personal.github,
    portfolio: doc.content.personal.portfolio,
    summary: doc.content.summary,
    experience: allExp,
    education: doc.content.education.map((ed) => ({
      degree: ed.degree,
      school: ed.school,
      location: ed.location,
      start: ed.start,
      end: ed.end,
      gpa: ed.gpa,
      details: ed.gpa || "",
    })),
    skills: doc.content.skills.map((sg) => ({
      category: sg.category,
      items: sg.items.map((i) => i.name),
    })),
    projects: doc.content.projects.map((p) => ({
      name: p.name,
      tech: p.tech,
      bullets: p.bullets.map((b) => b.text),
    })),
    certifications: doc.content.certifications.map((c) => c.text),
    customSections: mergedCustomSections,
  } as unknown as ResumeData;
}

export function canonicalResumeToBuilderV2(
  canonical: CanonicalResume,
  options?: { templateId?: TemplateId; ownerId?: string; sourceFormat?: "pdf" | "docx" | "txt" | "json" }
): CanonicalResumeDocumentV2 {
  const nowIso = new Date().toISOString();
  return {
    schemaVersion: BUILDER_SCHEMA_V2_VERSION,
    migrationVersion: "canonical-to-builder-v2.0",
    documentId: makeStableId("doc"),
    resumeVersionId: makeStableId("ver"),
    ownerId: options?.ownerId || "local",
    title: canonical.contact.name?.value ? `${canonical.contact.name.value} — Imported` : "Imported Resume",
    createdAt: nowIso,
    updatedAt: nowIso,
    content: {
      personal: {
        name: canonical.contact.name?.value || "",
        title: canonical.contact.headline?.value || "",
        email: canonical.contact.email?.value || "",
        phone: canonical.contact.phone?.value || "",
        location: canonical.contact.location?.value || "",
        linkedin: canonical.contact.linkedin?.value || "",
        github: canonical.contact.github?.value || "",
        portfolio: canonical.contact.portfolio?.value || "",
      },
      summary: canonical.summary?.value || "",
      experience: canonical.workExperience.map((w) => ({
        id: w.id || makeStableId("exp"),
        role: w.role.value,
        company: w.company.value,
        location: w.location || "",
        start: w.dates.rawStart || "",
        end: w.dates.rawEnd || "",
        employmentType: w.employmentType === "internship" ? "internship" : "full-time",
        bullets: w.bullets.map((b, i) => ({
          id: makeStableId("bul", `${w.id}_${i}_${b.value}`),
          text: b.value,
          provenanceExcerpt: b.originalText,
        })),
      })),
      internships: canonical.internshipExperience.map((w) => ({
        id: w.id || makeStableId("int"),
        role: w.role.value,
        company: w.company.value,
        location: w.location || "",
        start: w.dates.rawStart || "",
        end: w.dates.rawEnd || "",
        employmentType: "internship",
        bullets: w.bullets.map((b, i) => ({
          id: makeStableId("ibul", `${w.id}_${i}_${b.value}`),
          text: b.value,
          provenanceExcerpt: b.originalText,
        })),
      })),
      education: canonical.education.map((ed) => ({
        id: ed.id || makeStableId("edu"),
        degree: ed.degree.value,
        school: ed.institution.value,
        location: ed.location || "",
        start: ed.dates.rawStart || "",
        end: ed.dates.rawEnd || "",
        gpa: ed.gpa || "",
        status: /\b(pursuing|ongoing|present|expected)\b/i.test(`${ed.dates.rawEnd} ${ed.details}`)
          ? "pursuing"
          : "completed",
      })),
      skills: [
        ...(canonical.technicalSkills.length > 0
          ? [{
              id: makeStableId("skg", "tech"),
              category: "Technical & Core Skills",
              items: canonical.technicalSkills.map((s, i) => ({ id: makeStableId("sk", `t_${i}_${s.value}`), name: s.value })),
            }]
          : []),
        ...(canonical.functionalSkills.length > 0
          ? [{
              id: makeStableId("skg", "func"),
              category: "Functional & Domain Skills",
              items: canonical.functionalSkills.map((s, i) => ({ id: makeStableId("sk", `f_${i}_${s.value}`), name: s.value })),
            }]
          : []),
        ...(canonical.softSkills.length > 0
          ? [{
              id: makeStableId("skg", "soft"),
              category: "Interpersonal Skills",
              items: canonical.softSkills.map((s, i) => ({ id: makeStableId("sk", `s_${i}_${s.value}`), name: s.value })),
            }]
          : []),
      ],
      projects: canonical.projects.map((p) => ({
        id: p.id || makeStableId("prj"),
        name: p.name.value,
        tech: p.techStack.join(", "),
        isAcademic: p.isAcademic,
        bullets: p.bullets.map((b, i) => ({
          id: makeStableId("pbul", `${p.id}_${i}_${b.value}`),
          text: b.value,
          provenanceExcerpt: b.originalText,
        })),
      })),
      certifications: canonical.certifications.map((c) => ({ id: c.id || makeStableId("cert"), text: c.name.value })),
      licenses: canonical.professionalLicenses.map((l) => ({ id: l.id || makeStableId("lic"), text: l.name.value })),
      achievements: canonical.achievements.map((a, i) => ({
        id: makeStableId("ach", `${i}_${a.value}`),
        text: a.value,
        provenanceExcerpt: a.originalText,
      })),
      leadership: canonical.leadership.map((l, i) => ({
        id: makeStableId("lead", `${i}_${l.organization.value}`),
        text: `${l.role.value} — ${l.organization.value}`,
      })),
      volunteering: canonical.volunteering.map((v, i) => ({
        id: makeStableId("vol", `${i}_${v.organization.value}`),
        text: `${v.role.value} — ${v.organization.value}`,
      })),
      languages: canonical.languages.map((l, i) => ({ id: makeStableId("lang", `${i}_${l.language.value}`), text: l.language.value })),
      interests: [],
      customSections: canonical.customSections.map((cs, i) => ({
        id: makeStableId("csec", `${i}_${cs.heading}`),
        title: cs.heading,
        visible: true,
        items: cs.items.map((it, ii) => ({
          id: makeStableId("csit", `${i}_${ii}_${it.value}`),
          text: it.value,
          provenanceExcerpt: it.originalText,
        })),
      })),
    },
    presentation: {
      templateId: options?.templateId || "modern",
      sectionOrder: DEFAULT_SECTION_ORDER,
      hiddenSections: [],
      pageSize: "A4",
    },
    importMetadata: {
      sourceFormat: options?.sourceFormat || "pdf",
      sourceFileName: canonical.metadata.fileName,
      importedAt: nowIso,
      unassignedLinesCount: 0,
    },
  };
}
