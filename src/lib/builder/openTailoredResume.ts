import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import type { ResumeVersionRecord } from "./intelligentBuilderService";
import { getScopedItem, removeScopedItem, setScopedItem } from "./userScopedStorage";

/**
 * Makes a tailored resume the builder's current document. The builder prefers its V2
 * document over the legacy one, so the V2 copy is cleared. Whatever was open before is
 * kept as a saved version first, because the builder autosaves over it.
 */
export function openTailoredResumeInBuilder(data: ResumeData, jobDescription: string | null, template: TemplateId): void {
  const now = new Date().toISOString();
  const previous = getScopedItem("rs-current-resume-v2");
  if (previous) {
    try {
      const document = JSON.parse(previous) as ResumeVersionRecord["document"];
      const stored = JSON.parse(getScopedItem("rs-resume-versions-v2") || "[]") as unknown;
      const versions = Array.isArray(stored) ? (stored as ResumeVersionRecord[]) : [];
      const backup: ResumeVersionRecord = {
        id: `ver_backup_${Date.now()}`,
        name: `Before tailoring, ${new Date().toLocaleDateString()}`,
        isMaster: versions.length === 0,
        templateId: (getScopedItem("rs-current-template") as TemplateId | null) || template,
        targetJd: getScopedItem("rs-target-jd") || "",
        document,
        updatedAt: now,
        storageMode: "local",
      };
      setScopedItem("rs-resume-versions-v2", JSON.stringify([...versions, backup]));
    } catch {
      // An unreadable draft cannot be backed up.
    }
  }
  removeScopedItem("rs-current-resume-v2");
  setScopedItem("rs-current-resume", JSON.stringify(data));
  setScopedItem("rs-current-template", template);
  setScopedItem("rs-target-jd", jobDescription || "");
  setScopedItem("rs-builder-starter", "uploaded");
  // Newer than any cloud draft, so the builder does not load the old one over this.
  setScopedItem("rs-last-edited", now);
}
