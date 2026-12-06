/**
 * User-scoped browser storage utility for ResumeShot Builder.
 * Prevents cross-user data leakage in shared browsers by scoping keys to
 * `rs:u:<userId>:<key>` for authenticated users and `rs:guest:<key>` for guests.
 */

export const SCOPED_STORAGE_KEYS = [
  "rs-current-resume",
  "rs-current-resume-v2",
  "rs-resume-versions-v2",
  "rs-active-version-meta",
  "rs-active-version-id",
  "rs-current-template",
  "rs-builder-starter",
  "rs-target-jd",
  "rs-last-edited",
] as const;

export type ScopedStorageKey = (typeof SCOPED_STORAGE_KEYS)[number];

const ACTIVE_USER_KEY = "rs:active-user-id";
const LEGACY_QUARANTINE_KEY = "rs:legacy-quarantine";
const LEGACY_MIGRATION_DONE_PREFIX = "rs:legacy-migrated:";

export interface LegacyQuarantineBundle {
  quarantinedAt: string;
  entries: Partial<Record<ScopedStorageKey, string>>;
}

export interface CompactActiveVersionMeta {
  versionId: string;
  title?: string;
  updatedAt?: string;
  source?: string;
}

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function getActiveUserId(storage?: Storage): string | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const val = store.getItem(ACTIVE_USER_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setActiveUserId(userId: string | null, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    if (userId && userId.trim().length > 0) {
      store.setItem(ACTIVE_USER_KEY, userId.trim());
    } else {
      store.removeItem(ACTIVE_USER_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getScopedKey(key: string, userId?: string | null, storage?: Storage): string {
  const resolvedUser = userId !== undefined ? userId : getActiveUserId(storage);
  if (resolvedUser && resolvedUser.trim().length > 0) {
    return `rs:u:${resolvedUser.trim()}:${key}`;
  }
  return `rs:guest:${key}`;
}

export function getScopedItem(key: string, userId?: string | null, storage?: Storage): string | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    return store.getItem(getScopedKey(key, userId, store));
  } catch {
    return null;
  }
}

export function setScopedItem(
  key: string,
  value: string,
  userId?: string | null,
  storage?: Storage,
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(getScopedKey(key, userId, store), value);
  } catch {
    // Ignore storage quota errors
  }
}

export function removeScopedItem(key: string, userId?: string | null, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.removeItem(getScopedKey(key, userId, store));
  } catch {
    // Ignore
  }
}

/**
 * Store a compact pointer for rs-active-version-meta so full resume payloads
 * are never duplicated into active-version metadata.
 */
export function setCompactActiveVersionMeta(
  meta: CompactActiveVersionMeta | null,
  userId?: string | null,
  storage?: Storage,
): void {
  if (!meta) {
    removeScopedItem("rs-active-version-meta", userId, storage);
    return;
  }
  const compact: CompactActiveVersionMeta = {
    versionId: meta.versionId,
    ...(meta.title ? { title: meta.title } : {}),
    ...(meta.updatedAt ? { updatedAt: meta.updatedAt } : {}),
    ...(meta.source ? { source: meta.source } : {}),
  };
  setScopedItem("rs-active-version-meta", JSON.stringify(compact), userId, storage);
}

/**
 * Clears active session markers, guest keys, and any legacy unscoped keys on sign-out
 * so nothing leaks to the next user or guest session, while preserving `rs:u:<userId>:*`
 * so legitimate locally saved resumes survive logout when cloud persistence is unavailable.
 */
export function clearSessionScopedStorage(_userId?: string | null, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;

  try {
    for (const key of SCOPED_STORAGE_KEYS) {
      store.removeItem(`rs:guest:${key}`);
      store.removeItem(key);
    }
    store.removeItem(ACTIVE_USER_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Explicitly purges a specific user's locally cached scoped storage (e.g. user-initiated
 * "forget this device" action). Not called automatically on normal sign-out.
 */
export function purgeUserScopedStorage(userId: string, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store || !userId || !userId.trim()) return;
  const uid = userId.trim();
  try {
    for (const key of SCOPED_STORAGE_KEYS) {
      store.removeItem(`rs:u:${uid}:${key}`);
    }
  } catch {
    // Ignore
  }
}

/**
 * Extracts explicit ownerId from legacy JSON if present.
 */
function extractLegacyOwnerId(entries: Partial<Record<ScopedStorageKey, string>>): string | null {
  for (const key of ["rs-current-resume-v2", "rs-active-version-meta", "rs-current-resume"] as const) {
    const raw = entries[key];
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const owner =
        (typeof parsed.ownerId === "string" && parsed.ownerId) ||
        (typeof parsed.userId === "string" && parsed.userId) ||
        (typeof parsed.user_id === "string" && parsed.user_id);
      if (owner && owner.trim().length > 0) {
        return owner.trim();
      }
    } catch {
      // Non-JSON or malformed
    }
  }
  return null;
}

/**
 * Safely migrates legacy unscoped localStorage keys when an authenticated user logs in:
 * - Only migrates directly into `rs:u:<userId>:*` if the legacy payload has an explicit
 *   ownerId/userId matching `userId`.
 * - If legacy data has no verified ownerId (ambiguous) or belongs to a different owner,
 *   it is quarantined under `rs:legacy-quarantine` and removed from unscoped keys so
 *   another user never silently inherits it.
 */
export function migrateLegacyUnscopedStorage(
  userId: string,
  storage?: Storage,
): { status: "none" | "migrated" | "quarantined" } {
  const store = getSafeStorage(storage);
  if (!store || !userId || !userId.trim()) return { status: "none" };
  const uid = userId.trim();

  const legacyEntries: Partial<Record<ScopedStorageKey, string>> = {};
  let hasLegacy = false;

  try {
    for (const key of SCOPED_STORAGE_KEYS) {
      const val = store.getItem(key);
      if (val !== null) {
        legacyEntries[key] = val;
        hasLegacy = true;
      }
    }

    if (!hasLegacy) {
      return { status: "none" };
    }

    const ownerId = extractLegacyOwnerId(legacyEntries);
    if (ownerId && ownerId === uid) {
      for (const [key, val] of Object.entries(legacyEntries)) {
        if (typeof val === "string") {
          const scopedKey = getScopedKey(key, uid, store);
          if (store.getItem(scopedKey) === null) {
            store.setItem(scopedKey, val);
          }
          store.removeItem(key);
        }
      }
      store.setItem(`${LEGACY_MIGRATION_DONE_PREFIX}${uid}`, new Date().toISOString());
      return { status: "migrated" };
    }

    // Ambiguous or mismatched owner -> quarantine & clear unscoped keys
    const quarantine: LegacyQuarantineBundle = {
      quarantinedAt: new Date().toISOString(),
      entries: legacyEntries,
    };
    store.setItem(LEGACY_QUARANTINE_KEY, JSON.stringify(quarantine));
    for (const key of Object.keys(legacyEntries)) {
      store.removeItem(key);
    }
    return { status: "quarantined" };
  } catch {
    return { status: "none" };
  }
}

export function getLegacyQuarantine(storage?: Storage): LegacyQuarantineBundle | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(LEGACY_QUARANTINE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegacyQuarantineBundle;
    if (!parsed || typeof parsed !== "object" || !parsed.entries) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function recoverLegacyQuarantineToUser(userId: string, storage?: Storage): boolean {
  const store = getSafeStorage(storage);
  if (!store || !userId.trim()) return false;
  const bundle = getLegacyQuarantine(store);
  if (!bundle) return false;
  try {
    for (const [key, val] of Object.entries(bundle.entries)) {
      if (typeof val === "string") {
        setScopedItem(key, val, userId.trim(), store);
      }
    }
    store.removeItem(LEGACY_QUARANTINE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function discardLegacyQuarantine(storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.removeItem(LEGACY_QUARANTINE_KEY);
  } catch {
    // Ignore
  }
}
