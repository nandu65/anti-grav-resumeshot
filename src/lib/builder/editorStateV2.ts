/**
 * Canonical Resume Editor State, Immutable Operations, Rich-Text Sanitization & Conflict Handling (P4B)
 * Operates strictly on `CanonicalResumeDocumentV2` as the single source of truth.
 */

import {
  makeStableId,
  type CanonicalResumeDocumentV2,
  type StableBulletItem,
  type StableEducationItem,
  type StableExperienceItem,
} from "./builderSchemaV2.ts";
import type { TemplateId } from "@/lib/resumeTemplates";

export type AutosaveStatus =
  | "unsaved_changes"
  | "saving_locally"
  | "saved_locally"
  | "synchronizing"
  | "saved_to_cloud"
  | "offline"
  | "save_failed"
  | "conflict_detected";

export interface CanonicalEditorState {
  doc: CanonicalResumeDocumentV2;
  revision: number;
  activeSection: string;
  selectedEntryId: string | null;
  selectedBulletId: string | null;
  autosaveStatus: AutosaveStatus;
  conflictRemoteDoc?: CanonicalResumeDocumentV2;
}

function touchDoc(doc: CanonicalResumeDocumentV2): CanonicalResumeDocumentV2 {
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
  };
}

// ---------- Rich-Text Sanitization (XSS & Pasted-Script Protection) ----------

export function sanitizeRichTextHtml(rawHtml: string): string {
  if (!rawHtml) return "";
  let out = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(?:iframe|object|embed|form|input|button)[\s\S]*?>[\s\S]*?<\/(?:iframe|object|embed|form|input|button)>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/href\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, 'href="#"');

  // Strip all tags except safe formatting tags
  out = out.replace(/<\/?([a-z0-9]+)(?:\s+[^>]*)?>/gi, (full, tag: string) => {
    const t = tag.toLowerCase();
    if (["b", "strong", "i", "em", "u", "ul", "ol", "li", "br", "p", "span"].includes(t)) {
      return full.startsWith("</") ? `</${t}>` : `<${t}>`;
    }
    if (t === "a") {
      if (full.startsWith("</")) return "</a>";
      const hrefMatch = full.match(/href\s*=\s*["'](https?:\/\/[^"']+)["']/i);
      if (hrefMatch) {
        return `<a href="${hrefMatch[1]}" target="_blank" rel="noopener noreferrer">`;
      }
      return "<a>";
    }
    return "";
  });

  return out.trim();
}

// ---------- Section Management ----------

export function moveSectionById(
  doc: CanonicalResumeDocumentV2,
  sectionKey: string,
  direction: "up" | "down"
): CanonicalResumeDocumentV2 {
  const order = [...doc.presentation.sectionOrder];
  const idx = order.indexOf(sectionKey);
  if (idx === -1) return doc;
  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= order.length) return doc;
  [order[idx], order[targetIdx]] = [order[targetIdx], order[idx]];
  return touchDoc({
    ...doc,
    presentation: { ...doc.presentation, sectionOrder: order },
  });
}

export function toggleSectionVisibilityV2(
  doc: CanonicalResumeDocumentV2,
  sectionKey: string
): CanonicalResumeDocumentV2 {
  const hidden = new Set(doc.presentation.hiddenSections);
  if (hidden.has(sectionKey)) hidden.delete(sectionKey);
  else hidden.add(sectionKey);
  return touchDoc({
    ...doc,
    presentation: { ...doc.presentation, hiddenSections: Array.from(hidden) },
  });
}

export function switchTemplateV2(
  doc: CanonicalResumeDocumentV2,
  templateId: TemplateId
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    presentation: { ...doc.presentation, templateId },
  });
}

export function addCustomSectionV2(
  doc: CanonicalResumeDocumentV2,
  title: string
): CanonicalResumeDocumentV2 {
  const id = makeStableId("csec", title);
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      customSections: [
        ...doc.content.customSections,
        { id, title: title.trim() || "Custom Section", visible: true, items: [] },
      ],
    },
    presentation: {
      ...doc.presentation,
      sectionOrder: [...doc.presentation.sectionOrder, id],
    },
  });
}

// ---------- Entry Management ----------

export function addExperienceEntryV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships" = "experience"
): CanonicalResumeDocumentV2 {
  const newEntry: StableExperienceItem = {
    id: makeStableId(target === "internships" ? "int" : "exp"),
    role: "",
    company: "",
    location: "",
    start: "",
    end: "",
    employmentType: target === "internships" ? "internship" : "full-time",
    bullets: [{ id: makeStableId("bul"), text: "" }],
  };
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: [...doc.content[target], newEntry],
    },
  });
}

export function updateExperienceEntryV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  patch: Partial<Omit<StableExperienceItem, "id">>
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
    },
  });
}

export function deleteExperienceEntryV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].filter((e) => e.id !== entryId),
    },
  });
}

export function reorderExperienceEntryV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  direction: "up" | "down"
): CanonicalResumeDocumentV2 {
  const list = [...doc.content[target]];
  const idx = list.findIndex((e) => e.id === entryId);
  if (idx === -1) return doc;
  const nextIdx = direction === "up" ? idx - 1 : idx + 1;
  if (nextIdx < 0 || nextIdx >= list.length) return doc;
  [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
  return touchDoc({
    ...doc,
    content: { ...doc.content, [target]: list },
  });
}

export function moveExperienceBetweenSectionsV2(
  doc: CanonicalResumeDocumentV2,
  from: "experience" | "internships",
  to: "experience" | "internships",
  entryId: string
): CanonicalResumeDocumentV2 {
  if (from === to) return doc;
  const entry = doc.content[from].find((e) => e.id === entryId);
  if (!entry) return doc;
  const moved: StableExperienceItem = {
    ...entry,
    employmentType: to === "internships" ? "internship" : "full-time",
  };
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [from]: doc.content[from].filter((e) => e.id !== entryId),
      [to]: [...doc.content[to], moved],
    },
  });
}

export function addEducationEntryV2(doc: CanonicalResumeDocumentV2): CanonicalResumeDocumentV2 {
  const entry: StableEducationItem = {
    id: makeStableId("edu"),
    degree: "",
    school: "",
    location: "",
    start: "",
    end: "",
    gpa: "",
    status: "completed",
  };
  return touchDoc({
    ...doc,
    content: { ...doc.content, education: [...doc.content.education, entry] },
  });
}

export function updateEducationEntryV2(
  doc: CanonicalResumeDocumentV2,
  entryId: string,
  patch: Partial<Omit<StableEducationItem, "id">>
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      education: doc.content.education.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
    },
  });
}

// ---------- Bullet Management ----------

export function addBulletV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  text = ""
): CanonicalResumeDocumentV2 {
  const bullet: StableBulletItem = { id: makeStableId("bul"), text };
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) =>
        e.id === entryId ? { ...e, bullets: [...e.bullets, bullet] } : e
      ),
    },
  });
}

export function updateBulletV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  bulletId: string,
  newText: string
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) =>
        e.id === entryId
          ? {
              ...e,
              bullets: e.bullets.map((b) => (b.id === bulletId ? { ...b, text: newText } : b)),
            }
          : e
      ),
    },
  });
}

export function reorderBulletV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  bulletId: string,
  direction: "up" | "down"
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) => {
        if (e.id !== entryId) return e;
        const bullets = [...e.bullets];
        const idx = bullets.findIndex((b) => b.id === bulletId);
        if (idx === -1) return e;
        const nextIdx = direction === "up" ? idx - 1 : idx + 1;
        if (nextIdx < 0 || nextIdx >= bullets.length) return e;
        [bullets[idx], bullets[nextIdx]] = [bullets[nextIdx], bullets[idx]];
        return { ...e, bullets };
      }),
    },
  });
}

export function splitBulletV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  bulletId: string,
  splitAtIndex: number
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) => {
        if (e.id !== entryId) return e;
        const idx = e.bullets.findIndex((b) => b.id === bulletId);
        if (idx === -1) return e;
        const orig = e.bullets[idx];
        const left = orig.text.slice(0, splitAtIndex).trim();
        const right = orig.text.slice(splitAtIndex).trim();
        if (!right) return e;
        const nextBullets = [...e.bullets];
        nextBullets.splice(idx, 1, { ...orig, text: left }, { id: makeStableId("bul"), text: right });
        return { ...e, bullets: nextBullets };
      }),
    },
  });
}

export function mergeBulletsV2(
  doc: CanonicalResumeDocumentV2,
  target: "experience" | "internships",
  entryId: string,
  firstBulletId: string,
  secondBulletId: string
): CanonicalResumeDocumentV2 {
  return touchDoc({
    ...doc,
    content: {
      ...doc.content,
      [target]: doc.content[target].map((e) => {
        if (e.id !== entryId) return e;
        const b1 = e.bullets.find((b) => b.id === firstBulletId);
        const b2 = e.bullets.find((b) => b.id === secondBulletId);
        if (!b1 || !b2) return e;
        const mergedText = [b1.text.trim(), b2.text.trim()].filter(Boolean).join(" ");
        return {
          ...e,
          bullets: e.bullets
            .filter((b) => b.id !== secondBulletId)
            .map((b) => (b.id === firstBulletId ? { ...b, text: mergedText } : b)),
        };
      }),
    },
  });
}

// ---------- Multi-Tab Conflict Detection ----------

export function detectMultiTabConflict(
  currentDoc: CanonicalResumeDocumentV2,
  otherTabJson: string | null
): { hasConflict: boolean; remoteDoc?: CanonicalResumeDocumentV2 } {
  if (!otherTabJson) return { hasConflict: false };
  try {
    const parsed = JSON.parse(otherTabJson) as CanonicalResumeDocumentV2;
    if (!parsed || !parsed.updatedAt || !parsed.documentId) return { hasConflict: false };
    if (
      parsed.documentId === currentDoc.documentId &&
      new Date(parsed.updatedAt).getTime() > new Date(currentDoc.updatedAt).getTime() + 1000
    ) {
      return { hasConflict: true, remoteDoc: parsed };
    }
  } catch {
    return { hasConflict: false };
  }
  return { hasConflict: false };
}
