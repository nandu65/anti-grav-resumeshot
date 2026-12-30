import { parseResumeTextLocally } from "@/lib/resumeParser";
import { normalizeResumeSkills, type ResumeData } from "@/lib/resumeTemplates";

export interface TailoredSource {
  resume_text: string | null;
  professional_summary: string | null;
  improved_bullets: { original: string; improved: string }[] | null;
}

const normalize = (s: string) =>
  (s || "").toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").trim();

/** Finds "City, Region" in the contact block above the first section. */
function findLocation(text: string, known: string[]): string {
  const skip = new Set(known.map(normalize).filter(Boolean));
  const header = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 6);
  for (const line of header) {
    if (/^(summary|profile|experience|education|skills)\b/i.test(line)) break;
    for (const part of line.split(/[|•·]/).map((p) => p.trim())) {
      if (/^[\p{L} .'-]{2,30},\s*[\p{L} .'-]{2,30}$/u.test(part) && !skip.has(normalize(part))) return part;
    }
  }
  return "";
}

function parseOriginal(text: string): Partial<ResumeData> {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed) as Partial<ResumeData>;
    } catch {
      // Not builder JSON after all: read it as plain text.
    }
  }
  const parsed = parseResumeTextLocally(trimmed);
  return { ...parsed, location: parsed.location || findLocation(trimmed, [parsed.name, parsed.title]) };
}

/**
 * Applies the AI summary and bullet rewrites to the user's own resume.
 * Missing keywords and suggested skills are deliberately left out: the user has not
 * confirmed having them, so they must never appear in an exported resume.
 */
export function buildTailoredResume(source: TailoredSource): ResumeData {
  const original = parseOriginal(source.resume_text ?? "");
  const rewrites = new Map(
    (source.improved_bullets ?? [])
      .filter((b) => b?.original && b?.improved)
      .map((b) => [normalize(b.original), b.improved] as const),
  );
  const rewrite = (bullets: string[] | undefined) =>
    (bullets ?? []).map((b) => rewrites.get(normalize(b)) ?? b);

  return normalizeResumeSkills({
    ...original,
    name: original.name || "",
    title: original.title || "",
    email: original.email || "",
    phone: original.phone || "",
    location: original.location || "",
    links: original.links ?? [],
    summary: source.professional_summary || original.summary || "",
    experience: (original.experience ?? []).map((e) => ({ ...e, bullets: rewrite(e.bullets) })),
    leadership: (original.leadership ?? []).map((e) => ({ ...e, bullets: rewrite(e.bullets) })),
    education: original.education ?? [],
    projects: (original.projects ?? []).map((p) => ({ ...p, bullets: rewrite(p.bullets) })),
    skills: original.skills ?? [],
    certifications: original.certifications ?? [],
    settings: {
      ...original.settings,
      fontSize: original.settings?.fontSize || 11,
      fontFamily: original.settings?.fontFamily || "Inter, sans-serif",
    },
  } as ResumeData);
}

/** False when the saved text had no sections we could recognise, so an export would be nearly empty. */
export function hasResumeContent(resume: ResumeData): boolean {
  return Boolean(
    resume.experience?.length || resume.leadership?.length || resume.projects?.length || resume.education?.length,
  );
}
