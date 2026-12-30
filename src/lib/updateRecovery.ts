// After a deploy, a tab that was already open still asks for the old page files,
// which are gone. Reloading once picks up the new version.
const RELOADED_AT_KEY = "update-reload-at";
const RETRY_AFTER_MS = 60_000;

export function isMissingPageFile(error: unknown): boolean {
  const message = (error as { message?: string } | null)?.message ?? "";
  return /dynamically imported module|importing a module script failed|unable to preload css/i.test(message);
}

/** True at most once a minute, so a file that is really broken can't cause a reload loop. */
export function claimUpdateReload(error: unknown, now = Date.now()): boolean {
  if (!isMissingPageFile(error) || navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT_KEY)) || 0;
    if (now - last < RETRY_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
