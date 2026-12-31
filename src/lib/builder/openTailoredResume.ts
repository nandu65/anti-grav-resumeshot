import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import { backUpCurrentResume } from "./guestWork";
import { removeScopedItem, setScopedItem } from "./userScopedStorage";

/**
 * Makes a tailored resume the builder's current document. The builder prefers its V2
 * document over the legacy one, so the V2 copy is cleared. Whatever was open before is
 * kept as a saved version first, because the builder autosaves over it.
 */
export function openTailoredResumeInBuilder(data: ResumeData, jobDescription: string | null, template: TemplateId): void {
  const now = new Date().toISOString();
  backUpCurrentResume("Before tailoring", undefined, template);
  removeScopedItem("rs-current-resume-v2");
  setScopedItem("rs-current-resume", JSON.stringify(data));
  setScopedItem("rs-current-template", template);
  setScopedItem("rs-target-jd", jobDescription || "");
  setScopedItem("rs-builder-starter", "uploaded");
  // Newer than any cloud draft, so the builder does not load the old one over this.
  setScopedItem("rs-last-edited", now);
}
