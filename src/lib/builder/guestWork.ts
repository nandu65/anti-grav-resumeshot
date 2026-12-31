import type { ResumeVersionRecord } from "./intelligentBuilderService";
import type { TemplateId } from "@/lib/resumeTemplates";
import { getScopedItem, removeScopedItem, setScopedItem, SCOPED_STORAGE_KEYS } from "./userScopedStorage";

/**
 * A visitor can build a whole resume before signing in to download it. When they choose to
 * sign in from the builder, that resume becomes the account's current one. Whatever the
 * account had open is kept as a saved version.
 */
const CARRY_KEY = "rs:carry-guest";
const CARRY_FOR_MS = 60 * 60 * 1000;
const adoptedKey = (userId: string) => `rs:adopted:${userId}`;
const WORK_KEYS = ["rs-current-resume", "rs-current-resume-v2", "rs-current-template", "rs-builder-starter", "rs-target-jd"] as const;

/** Call when a visitor goes from the builder to the sign-in page. */
export function carryGuestWork(): void {
  try { localStorage.setItem(CARRY_KEY, String(Date.now())); } catch { /* storage blocked */ }
}

/** Keeps the open document as a saved version, because something else is about to replace it. */
export function backUpCurrentResume(label: string, userId?: string | null, template: TemplateId = "modern"): void {
  const previous = getScopedItem("rs-current-resume-v2", userId);
  if (!previous) return;
  try {
    const document = JSON.parse(previous) as ResumeVersionRecord["document"];
    const stored = JSON.parse(getScopedItem("rs-resume-versions-v2", userId) || "[]") as unknown;
    const versions = Array.isArray(stored) ? (stored as ResumeVersionRecord[]) : [];
    const backup: ResumeVersionRecord = {
      id: `ver_backup_${Date.now()}`,
      name: `${label}, ${new Date().toLocaleDateString()}`,
      isMaster: versions.length === 0,
      templateId: (getScopedItem("rs-current-template", userId) as TemplateId | null) || template,
      targetJd: getScopedItem("rs-target-jd", userId) || "",
      document,
      updatedAt: new Date().toISOString(),
      storageMode: "local",
    };
    setScopedItem("rs-resume-versions-v2", JSON.stringify([...versions, backup]), userId);
  } catch {
    // An unreadable draft cannot be backed up.
  }
}

/** Moves the visitor's resume into the account that just signed in. Runs before the builder reads storage. */
export function adoptGuestWork(userId: string): boolean {
  try {
    const asked = Number(localStorage.getItem(CARRY_KEY));
    if (!asked) return false;
    localStorage.removeItem(CARRY_KEY);
    if (Date.now() - asked > CARRY_FOR_MS || !getScopedItem("rs-current-resume", null)) return false;

    backUpCurrentResume("Before signing in", userId);
    for (const key of WORK_KEYS) {
      const value = getScopedItem(key, null);
      if (value === null) removeScopedItem(key, userId);
      else setScopedItem(key, value, userId);
    }
    setScopedItem("rs-last-edited", new Date().toISOString(), userId);
    for (const key of SCOPED_STORAGE_KEYS) removeScopedItem(key, null);
    localStorage.setItem(adoptedKey(userId), "1");
    return true;
  } catch {
    return false;
  }
}

/** True until the account's cloud draft, which the visitor's resume replaces, has been kept as a version. */
export function cloudDraftNeedsBackup(userId: string): boolean {
  try { return localStorage.getItem(adoptedKey(userId)) !== null; } catch { return false; }
}

export function cloudDraftBackedUp(userId: string): void {
  try { localStorage.removeItem(adoptedKey(userId)); } catch { /* storage blocked */ }
}
