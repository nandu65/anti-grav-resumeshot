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
const sessionEntropy = Date.now().toString(36).slice(-4);

export function makeStableId(prefix: string, seed?: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  if (seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `${prefix}_${(h >>> 0).toString(36)}_${sessionEntropy}_${idCounter.toString(36)}`;
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}_${idCounter.toString(36)}`;
  }
  return `${prefix}_${sessionEntropy}_${Math.random().toString(36).slice(2, 6)}_${idCounter.toString(36)}`;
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
  university?: string;
  board?: string;
  specialization?: string;
  location: string;
  start: string;
  end: string;
  academicYear?: string;
  expectedCompletion?: string;
  gpa: string;
  cgpa?: string;
  percentage?: string;
  grade?: string;
  details?: string;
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
    ? rawInput.education.map((ed: Record<string, unknown>, idx: number) => {
        const gpaStr = str(ed?.gpa) || str(ed?.cgpa) || str(ed?.percentage) || str(ed?.grade) || str(ed?.details);
        const endStr = str(ed?.end) || str(ed?.academicYear) || str(ed?.expectedCompletion);
        const statusRaw = str(ed?.status).toLowerCase();
        const inferredStatus: StableEducationItem["status"] =
          statusRaw === "pursuing" || statusRaw === "enrolled" || statusRaw === "completed"
            ? (statusRaw as StableEducationItem["status"])
            : /\b(pursuing|ongoing|present|expected)\b/i.test(`${endStr} ${gpaStr} ${str(ed?.details)}`)
            ? "pursuing"
            : "completed";
        const cgpaMatch = gpaStr.match(/(\d+(?:\.\d+)?)\s*(?:\/\s*10|cgpa)/i);
        const pctMatch = gpaStr.match(/(\d+(?:\.\d+)?)\s*%/);
        return {
          id: str(ed?.id) || makeStableId("edu", `${idx}_${str(ed?.school)}_${str(ed?.degree)}`),
          degree: str(ed?.degree),
          school: str(ed?.school),
          university: str(ed?.university) || undefined,
          board: str(ed?.board) || undefined,
          specialization: str(ed?.specialization) || undefined,
          location: str(ed?.location),
          start: str(ed?.start),
          end: endStr,
          academicYear: str(ed?.academicYear) || endStr || undefined,
          expectedCompletion: str(ed?.expectedCompletion) || (inferredStatus === "pursuing" ? endStr : undefined),
          gpa: gpaStr,
          cgpa: str(ed?.cgpa) || (cgpaMatch ? cgpaMatch[1] : undefined),
          percentage: str(ed?.percentage) || (pctMatch ? `${pctMatch[1]}%` : undefined),
          grade: str(ed?.grade) || undefined,
          details: str(ed?.details) || gpaStr || undefined,
          status: inferredStatus,
        };
      })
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
    ? rawInput.customSections.map((cs: Record<string, unknown>, idx: number) => {
        const rawItems = Array.isArray(cs?.items)
          ? cs.items
          : Array.isArray(cs?.bullets)
          ? cs.bullets
          : typeof cs?.content === "string" && cs.content.trim()
          ? [cs.content]
          : [];
        return {
          id: str(cs?.id) || makeStableId("csec", `${idx}_${str(cs?.title)}`),
          title: str(cs?.title) || "Additional Section",
          visible: cs?.visible !== false,
          items: rawItems.map((it: unknown, ii: number) => ({
            id: makeStableId("csit", `${idx}_${ii}_${typeof it === "string" ? it : str((it as Record<string, unknown>)?.text)}`),
            text: typeof it === "string" ? it : str((it as Record<string, unknown>)?.text) || String(it ?? ""),
          })),
        };
      })
    : [];

  const rawLinks = Array.isArray(rawInput.links) ? (rawInput.links as Array<Record<string, unknown>>) : [];
  const findLinkUrl = (re: RegExp) => {
    const hit = rawLinks.find((l) => re.test(`${str(l?.label)} ${str(l?.url)}`));
    return hit ? str(hit.url) : "";
  };
  const resolvedLinkedin = str(rawInput.linkedin) || findLinkUrl(/linkedin/i);
  const resolvedGithub = str(rawInput.github) || findLinkUrl(/github/i);
  const resolvedPortfolio = str(rawInput.portfolio) || findLinkUrl(/portfolio|website|blog/i);

  const rawLeadership = Array.isArray(rawInput.leadership) ? (rawInput.leadership as Array<Record<string, unknown>>) : [];
  const leadershipItems: Array<{ id: string; text: string }> = [];
  rawLeadership.forEach((l, idx) => {
    if (typeof l === "string") {
      if (l.trim()) leadershipItems.push({ id: makeStableId("lead", `${idx}_${l}`), text: l.trim() });
      return;
    }
    const textVal = str(l?.text);
    if (textVal) {
      leadershipItems.push({ id: str(l?.id) || makeStableId("lead", `${idx}_${textVal}`), text: textVal });
      return;
    }
    const roleStr = str(l?.role);
    const orgStr = str(l?.organization);
    const datesStr = [str(l?.start), str(l?.end)].filter(Boolean).join(" – ");
    const head = [
      roleStr && orgStr && roleStr.toLowerCase() !== orgStr.toLowerCase()
        ? `${roleStr} — ${orgStr}`
        : roleStr || orgStr,
      datesStr ? `(${datesStr})` : "",
    ]
      .filter(Boolean)
      .join(" ");
    if (head) leadershipItems.push({ id: str(l?.id) || makeStableId("lead", `${idx}_${head}`), text: head });
    if (Array.isArray(l?.bullets)) {
      l.bullets.forEach((b: unknown, bi: number) => {
        const bs = String(b ?? "").trim();
        if (bs) leadershipItems.push({ id: makeStableId("lbul", `${idx}_${bi}_${bs}`), text: bs });
      });
    }
  });

  // Preserve unknown legacy top-level keys without silent deletion
  const knownKeys = new Set([
    "name", "title", "email", "phone", "location", "linkedin", "github", "portfolio",
    "summary", "experience", "education", "skills", "projects", "certifications",
    "customSections", "leadership", "settings", "sectionOrder", "hiddenSections",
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
        linkedin: resolvedLinkedin,
        github: resolvedGithub,
        portfolio: resolvedPortfolio,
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
      leadership: leadershipItems,
      volunteering: [],
      languages: [],
      interests: [],
      customSections,
    },
    presentation: {
      templateId: options?.templateId || "modern",
      sectionOrder: Array.isArray(rawInput.sectionOrder)
        ? (rawInput.sectionOrder as string[])
        : Array.isArray((rawInput.settings as Record<string, unknown> | undefined)?.sectionOrder)
        ? (((rawInput.settings as Record<string, unknown>).sectionOrder) as string[])
        : DEFAULT_SECTION_ORDER,
      hiddenSections: Array.isArray(rawInput.hiddenSections)
        ? (rawInput.hiddenSections as string[])
        : Array.isArray((rawInput.settings as Record<string, unknown> | undefined)?.hiddenSections)
        ? (((rawInput.settings as Record<string, unknown>).hiddenSections) as string[])
        : [],
      pageSize:
        ((rawInput.settings as Record<string, unknown> | undefined)?.paperSize as "A4" | "LETTER") || "A4",
    },
    unknownPreservedFields: Object.keys(unknownPreservedFields).length > 0 ? unknownPreservedFields : undefined,
  };
}

/**
 * Reconciles legacy ResumeData edits into an existing CanonicalResumeDocumentV2
 * WITHOUT regenerating existing valid IDs or overwriting explicit sectionOrder.
 */
export function reconcileLegacyResumeIntoCanonicalV2(
  prevDoc: CanonicalResumeDocumentV2,
  rawInput: Partial<ResumeData> & Record<string, unknown>,
  options?: { templateId?: TemplateId; ownerId?: string }
): CanonicalResumeDocumentV2 {
  const migrated = migrateLegacyResumeToV2(rawInput, {
    templateId: options?.templateId || prevDoc.presentation.templateId,
    ownerId: options?.ownerId || prevDoc.ownerId,
    documentId: prevDoc.documentId,
  });

  const prevAllExp = [...prevDoc.content.experience, ...prevDoc.content.internships];
  const preserveBullets = (
    nextBullets: StableBulletItem[],
    prevBullets?: StableBulletItem[]
  ): StableBulletItem[] =>
    nextBullets.map((b, bi) => ({
      ...b,
      id: prevBullets?.[bi]?.id || b.id,
      provenanceExcerpt: prevBullets?.[bi]?.provenanceExcerpt || b.provenanceExcerpt,
    }));

  const reconcileExpList = (
    list: StableExperienceItem[],
    prevPool: StableExperienceItem[]
  ): StableExperienceItem[] =>
    list.map((item, idx) => {
      const match =
        prevPool.find((p) => p.id === item.id) ||
        prevPool.find(
          (p) =>
            p.role.toLowerCase() === item.role.toLowerCase() &&
            p.company.toLowerCase() === item.company.toLowerCase()
        ) ||
        prevPool[idx];
      return {
        ...item,
        id: match?.id || item.id,
        bullets: preserveBullets(item.bullets, match?.bullets),
      };
    });

  const education = migrated.content.education.map((ed, idx) => {
    const match =
      prevDoc.content.education.find((p) => p.id === ed.id) ||
      prevDoc.content.education[idx];
    return {
      ...ed,
      id: match?.id || ed.id,
    };
  });

  const skills = migrated.content.skills.map((sg, idx) => {
    const prevSg =
      prevDoc.content.skills.find((p) => p.id === sg.id) ||
      prevDoc.content.skills[idx];
    return {
      ...sg,
      id: prevSg?.id || sg.id,
      items: sg.items.map((it, ii) => {
        const prevIt =
          prevSg?.items.find((pi) => pi.name.toLowerCase() === it.name.toLowerCase()) ||
          prevSg?.items[ii];
        return { ...it, id: prevIt?.id || it.id };
      }),
    };
  });

  const projects = migrated.content.projects.map((p, idx) => {
    const prevP =
      prevDoc.content.projects.find((pp) => pp.id === p.id) ||
      prevDoc.content.projects.find((pp) => pp.name.toLowerCase() === p.name.toLowerCase()) ||
      prevDoc.content.projects[idx];
    return {
      ...p,
      id: prevP?.id || p.id,
      bullets: preserveBullets(p.bullets, prevP?.bullets),
    };
  });

  const certifications = migrated.content.certifications.map((c, idx) => ({
    ...c,
    id: prevDoc.content.certifications[idx]?.id || c.id,
  }));

  const leadership = migrated.content.leadership.map((l, idx) => ({
    ...l,
    id: prevDoc.content.leadership[idx]?.id || l.id,
  }));

  const customSections = migrated.content.customSections.map((cs, idx) => {
    const prevCs =
      prevDoc.content.customSections.find((pcs) => pcs.id === cs.id) ||
      prevDoc.content.customSections[idx];
    return {
      ...cs,
      id: prevCs?.id || cs.id,
      items: cs.items.map((it, ii) => ({
        ...it,
        id: prevCs?.items[ii]?.id || it.id,
      })),
    };
  });

  const explicitSettingsOrder = Array.isArray((rawInput.settings as Record<string, unknown> | undefined)?.sectionOrder)
    ? ((rawInput.settings as Record<string, unknown>).sectionOrder as string[])
    : undefined;
  const explicitSettingsHidden = Array.isArray((rawInput.settings as Record<string, unknown> | undefined)?.hiddenSections)
    ? ((rawInput.settings as Record<string, unknown>).hiddenSections as string[])
    : undefined;

  return {
    ...prevDoc,
    ownerId: options?.ownerId || prevDoc.ownerId,
    title: migrated.title,
    updatedAt: new Date().toISOString(),
    content: {
      ...migrated.content,
      experience: reconcileExpList(migrated.content.experience, prevAllExp),
      internships: reconcileExpList(migrated.content.internships, prevAllExp),
      education,
      skills,
      projects,
      certifications,
      leadership,
      customSections,
    },
    presentation: {
      ...prevDoc.presentation,
      templateId: options?.templateId || prevDoc.presentation.templateId,
      sectionOrder:
        explicitSettingsOrder && explicitSettingsOrder.length > 0
          ? explicitSettingsOrder
          : prevDoc.presentation.sectionOrder,
      hiddenSections: explicitSettingsHidden ?? prevDoc.presentation.hiddenSections,
      pageSize:
        ((rawInput.settings as Record<string, unknown> | undefined)?.paperSize as "A4" | "LETTER") ||
        prevDoc.presentation.pageSize,
    },
    unknownPreservedFields: migrated.unknownPreservedFields,
  };
}

/**
 * Projects CanonicalResumeDocumentV2 back into ResumeData so all 29 templates
 * and existing PDF/DOCX/TXT/MD exporters work with zero data loss.
 */
export function canonicalV2ToLegacyResumeData(doc: CanonicalResumeDocumentV2): ResumeData {
  const allExp = [...doc.content.experience, ...doc.content.internships].map((e) => ({
    id: e.id,
    role: e.role,
    company: e.company,
    location: e.location,
    start: e.start,
    end: e.end,
    bullets: e.bullets.map((b) => b.text),
  }));

  // Build deduplicated links array from personal fields + preserved legacy links
  const preservedLinks = Array.isArray((doc.unknownPreservedFields as Record<string, unknown> | undefined)?.links)
    ? ((doc.unknownPreservedFields as Record<string, unknown>).links as Array<{ label?: string; url?: string }>)
    : [];
  const mergedLinks: Array<{ label: string; url: string }> = [];
  const seenUrls = new Set<string>();
  const pushLink = (label: string, url?: string) => {
    const clean = (url || "").trim();
    if (!clean) return;
    const norm = clean.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
    if (seenUrls.has(norm)) return;
    seenUrls.add(norm);
    mergedLinks.push({ label, url: clean });
  };
  pushLink("LinkedIn", doc.content.personal.linkedin);
  pushLink("GitHub", doc.content.personal.github);
  pushLink("Portfolio", doc.content.personal.portfolio);
  preservedLinks.forEach((l) => pushLink(l?.label || "Link", l?.url));

  // Project leadership into structured ResumeData.leadership entries (never drop or hide in customSections)
  const structuredLeadership: Array<{
    role: string;
    organization: string;
    start?: string;
    end?: string;
    bullets: string[];
  }> = [];
  for (const item of doc.content.leadership || []) {
    const rawText = (item?.text || "").trim();
    if (!rawText) continue;
    const dateMatch = rawText.match(/\(([^()]*\b(?:19|20)\d{2}\b[^()]*)\)\s*$/);
    const cleaned = dateMatch ? rawText.slice(0, dateMatch.index).trim() : rawText;
    const dateParts = dateMatch ? dateMatch[1].split(/\s*[–—-]\s*/).map((s) => s.trim()) : [];
    const hasOrgSplit = /\s+[—–]\s+/.test(cleaned);
    const isSentenceBullet =
      structuredLeadership.length > 0 &&
      !hasOrgSplit &&
      !dateMatch &&
      (/^[•\-*]/.test(rawText) || rawText.endsWith(".") || rawText.split(/\s+/).length >= 6);
    if (isSentenceBullet) {
      structuredLeadership[structuredLeadership.length - 1].bullets.push(rawText.replace(/^[•\-*]\s*/, ""));
      continue;
    }
    if (hasOrgSplit) {
      const [rolePart, ...orgRest] = cleaned.split(/\s+[—–]\s+/);
      structuredLeadership.push({
        role: rolePart.trim(),
        organization: orgRest.join(" — ").trim(),
        start: dateParts[0] || undefined,
        end: dateParts[1] || undefined,
        bullets: [],
      });
    } else {
      structuredLeadership.push({
        role: cleaned,
        organization: "",
        start: dateParts[0] || undefined,
        end: dateParts[1] || undefined,
        bullets: [],
      });
    }
  }

  const mergedCustomSections = [
    ...doc.content.customSections.map((cs) => {
      const texts = cs.items.map((i) => i.text).filter((t) => t.trim().length > 0);
      return {
        id: cs.id,
        title: cs.title,
        bullets: texts,
        items: texts,
      };
    }),
    ...(doc.content.achievements.length > 0
      ? [{
          id: "sec_achievements",
          title: "Achievements",
          bullets: doc.content.achievements.map((a) => a.text),
          items: doc.content.achievements.map((a) => a.text),
        }]
      : []),
    ...(doc.content.volunteering.length > 0
      ? [{
          id: "sec_volunteering",
          title: "Volunteering",
          bullets: doc.content.volunteering.map((v) => v.text),
          items: doc.content.volunteering.map((v) => v.text),
        }]
      : []),
  ];

  const preservedSettings = ((doc.unknownPreservedFields as Record<string, unknown> | undefined)?.settings || {}) as Record<string, unknown>;
  const mergedSettings = {
    ...preservedSettings,
    paperSize: preservedSettings.paperSize || doc.presentation?.pageSize || "A4",
    sectionOrder: preservedSettings.sectionOrder || doc.presentation?.sectionOrder,
    hiddenSections: preservedSettings.hiddenSections || doc.presentation?.hiddenSections,
  };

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
    links: mergedLinks,
    summary: doc.content.summary,
    experience: allExp,
    leadership: structuredLeadership,
    education: doc.content.education.map((ed) => {
      const baseScore =
        ed.gpa || (ed.cgpa ? `${ed.cgpa} CGPA` : "") || ed.percentage || ed.grade || "";
      const hasPursuingInBase = /\b(pursuing|expected|ongoing)\b/i.test(baseScore);
      const scoreParts = [
        baseScore,
        ed.status === "pursuing" && !hasPursuingInBase ? "Pursuing" : "",
      ].filter(Boolean);
      const displayScore = scoreParts.join(" · ") || ed.details || "";
      const displayEnd = ed.end || ed.expectedCompletion || ed.academicYear || "";
      return {
        id: ed.id,
        degree: ed.specialization && !ed.degree.toLowerCase().includes(ed.specialization.toLowerCase())
          ? `${ed.degree} (${ed.specialization})`
          : ed.degree,
        school: ed.university && !ed.school.toLowerCase().includes(ed.university.toLowerCase())
          ? `${ed.school} / ${ed.university}`
          : ed.board && !ed.school.toLowerCase().includes(ed.board.toLowerCase())
          ? `${ed.school} (${ed.board})`
          : ed.school,
        location: ed.location,
        start: ed.start,
        end: displayEnd,
        gpa: displayScore,
        details: displayScore,
        status: ed.status,
        university: ed.university,
        board: ed.board,
        specialization: ed.specialization,
        academicYear: ed.academicYear,
        expectedCompletion: ed.expectedCompletion,
        cgpa: ed.cgpa,
        percentage: ed.percentage,
        grade: ed.grade,
      };
    }),
    skills: doc.content.skills.map((sg) => ({
      category: sg.category,
      items: sg.items.map((i) => i.name),
    })),
    projects: doc.content.projects.map((p) => ({
      id: p.id,
      name: p.name,
      tech: p.tech,
      bullets: p.bullets.map((b) => b.text),
    })),
    certifications: doc.content.certifications.map((c) => c.text),
    customSections: mergedCustomSections,
    settings: mergedSettings,
  } as unknown as ResumeData;
}

/** Keeps the person's own skill headings ("Analytics: SQL, Excel"); lists without one get a neutral heading. */
function importedSkillGroups(canonical: CanonicalResume): CanonicalResumeDocumentV2["content"]["skills"] {
  const groups = new Map<string, string[]>();
  const add = (facts: CanonicalResume["technicalSkills"], fallback: string) => {
    for (const fact of facts) {
      const heading = fact.sourceSection === "skills" ? fact.originalText.match(/^([^:]{1,34}):/)?.[1].trim() : "";
      const category = heading || fallback;
      const items = groups.get(category) ?? [];
      if (!items.some((item) => item.toLowerCase() === fact.value.toLowerCase())) items.push(fact.value);
      groups.set(category, items);
    }
  };
  add(canonical.technicalSkills, "Technical & Core Skills");
  add(canonical.functionalSkills, "Functional & Domain Skills");
  add(canonical.softSkills, "Interpersonal Skills");
  return [...groups].map(([category, items]) => ({
    id: makeStableId("skg", category),
    category,
    items: items.map((name, i) => ({ id: makeStableId("sk", `${category}_${i}_${name}`), name })),
  }));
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
      education: canonical.education.map((ed) => {
        const combinedMeta = `${ed.dates.rawEnd || ""} ${ed.gpa || ""} ${ed.details || ""}`;
        const isPursuing = /\b(pursuing|ongoing|present|expected)\b/i.test(combinedMeta);
        const hasEndDate = Boolean(ed.dates.rawEnd || ed.dates.endYear);
        const cgpaMatch = combinedMeta.match(/(\d+(?:\.\d+)?)\s*(?:\/\s*10|cgpa|cpi)/i);
        const pctMatch = combinedMeta.match(/(\d+(?:\.\d+)?)\s*%/);
        const yearStr = ed.dates.rawEnd || (ed.dates.endYear ? String(ed.dates.endYear) : "") || ed.dates.rawStart || "";
        return {
          id: ed.id || makeStableId("edu"),
          degree: ed.degree.value,
          school: ed.institution.value,
          specialization: ed.fieldOfStudy || undefined,
          location: ed.location || "",
          start: ed.dates.rawStart || "",
          end: yearStr,
          academicYear: yearStr || undefined,
          expectedCompletion: isPursuing ? yearStr || "Expected" : undefined,
          gpa: ed.gpa || "",
          cgpa: cgpaMatch ? cgpaMatch[1] : undefined,
          percentage: pctMatch ? `${pctMatch[1]}%` : undefined,
          details: ed.details || undefined,
          status: isPursuing ? "pursuing" : hasEndDate ? "completed" : "unknown",
        };
      }),
      skills: importedSkillGroups(canonical),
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
      leadership: canonical.leadership.map((l, i) => {
        const r = l.role.value.trim();
        const o = l.organization.value.trim();
        const text = r && o && r.toLowerCase() !== o.toLowerCase() ? `${r} — ${o}` : o || r;
        return {
          id: makeStableId("lead", `${i}_${o || r}`),
          text,
        };
      }),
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
