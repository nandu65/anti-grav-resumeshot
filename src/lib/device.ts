/**
 * Recognises this browser, so the free resumes are counted per device and not only per account.
 * A web page can't read a device's real ID. We keep a random mark in the browser, plus a short
 * code made from details like the screen and graphics chip. The server stores both scrambled.
 */
const KEY = "rs:device";
const VALID = /^[a-z0-9-]{16,64}$/i;

function readCookie(): string {
  return document.cookie.split("; ").find((c) => c.startsWith("rs_device="))?.slice("rs_device=".length) ?? "";
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The same mark is kept in two places, so clearing one doesn't lose it. */
export function getDeviceId(): string {
  let stored = "";
  try { stored = localStorage.getItem(KEY) ?? ""; } catch { /* storage blocked */ }
  const id = [stored, readCookie()].find((v) => VALID.test(v)) ?? randomId();
  let kept = false;
  try { localStorage.setItem(KEY, id); kept = true; } catch { /* storage blocked */ }
  document.cookie = `rs_device=${id}; path=/; max-age=31536000; SameSite=Lax`;
  // A mark that can't be kept would look like a new device every time.
  return kept || readCookie() === id ? id : "";
}

function graphicsChip(): string {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  } catch {
    return "";
  }
}

async function getDeviceLook(): Promise<string> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const chip = graphicsChip();
  // Without the graphics chip the rest is too common to tell two devices apart.
  if (!chip || !crypto.subtle) return "";
  const sizes = [screen.width, screen.height].sort((a, b) => a - b);
  const details = [chip, ...sizes, screen.colorDepth, nav.hardwareConcurrency, nav.deviceMemory, nav.maxTouchPoints,
    nav.platform, nav.language, Intl.DateTimeFormat().resolvedOptions().timeZone].join("|");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(details));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getDevice(): Promise<{ id: string; look: string }> {
  return { id: getDeviceId(), look: await getDeviceLook().catch(() => "") };
}
