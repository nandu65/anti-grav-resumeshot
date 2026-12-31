import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

export const config = {
  maxDuration: 60,
};

const MAX_HTML_LENGTH = 4 * 1024 * 1024;
const MAX_EXPORTS_PER_MINUTE = 10;
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);
const ASSET_TYPES = new Set(["stylesheet", "font", "image"]);

// Public by design: the same values ship in the browser bundle.
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

async function getUserId(authorization: unknown): Promise<string | null> {
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: SUPABASE_KEY! },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const user = await response.json();
  return typeof user?.id === "string" ? user.id : null;
}

/** The website asks for the download first. This stops the PDF maker being used without that. */
async function mayMakePdf(authorization: string): Promise<boolean> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/can_make_pdf`, {
    method: "POST",
    headers: { Authorization: authorization, apikey: SUPABASE_KEY!, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`can_make_pdf: ${response.status}`);
  return (await response.json()) === true;
}

// Per server instance, so this slows abuse down rather than enforcing an exact global limit.
const recentExports = new Map<string, number[]>();
function isRateLimited(userId: string): boolean {
  const now = Date.now();
  for (const [id, times] of recentExports) {
    if (now - times[times.length - 1] > 60_000) recentExports.delete(id);
  }
  const times = (recentExports.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (times.length >= MAX_EXPORTS_PER_MINUTE) return true;
  recentExports.set(userId, [...times, now]);
  return false;
}

/** The page may load only inline data, Google Fonts and this site's own static assets. */
export function isAllowedRequest(rawUrl: string, resourceType: string, siteHost: string | undefined): boolean {
  if (rawUrl === "about:blank") return true;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!ASSET_TYPES.has(resourceType)) return false;
  if (url.protocol === "data:") return true;
  if (url.protocol === "https:" && FONT_HOSTS.has(url.host)) return true;
  return Boolean(siteHost) && url.host === siteHost && url.pathname.startsWith("/assets/");
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error("PDF export: VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are not set");
    return res.status(503).json({ error: "PDF export is not configured." });
  }

  let browser: any = null;

  try {
    const userId = await getUserId(req.headers?.authorization);
    if (!userId) {
      return res.status(401).json({ error: "Please sign in to export a PDF." });
    }
    if (!(await mayMakePdf(req.headers.authorization))) {
      return res.status(402).json({ error: "This download isn't covered by your plan." });
    }
    if (isRateLimited(userId)) {
      return res.status(429).json({ error: "Too many exports. Please wait a minute and try again." });
    }

    const { html, title = "Resume" } = req.body || {};

    if (!html || typeof html !== "string") {
      return res.status(400).json({ error: "Missing required 'html' string in request body." });
    }
    if (html.length > MAX_HTML_LENGTH) {
      return res.status(413).json({ error: "This resume is too large to export." });
    }

    chromium.setGraphicsMode = false;

    let executablePath: string = "";
    if (process.platform === "win32") {
      const fs = await import("fs");
      const candidates = [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        (process.env.LOCALAPPDATA || "") + "\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      ].filter(Boolean) as string[];

      for (const p of candidates) {
        if (fs.existsSync(p)) {
          executablePath = p;
          break;
        }
      }
    }

    if (!executablePath) {
      executablePath = await chromium.executablePath(process.env.CHROMIUM_EXECUTABLE_URL || undefined);
    }

    browser = await puppeteer.launch({
      args: [...chromium.args, "--disable-dev-shm-usage", "--no-sandbox", "--disable-setuid-sandbox"],
      defaultViewport: {
        width: 794,
        height: 1123,
        deviceScaleFactor: 2,
      },
      executablePath,
      headless: chromium.headless,
    });

    const page = await browser.newPage();

    // The HTML comes from the caller: never run its scripts or let it reach other hosts.
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (request: any) => {
      const allowed = isAllowedRequest(request.url(), request.resourceType(), req.headers?.host);
      void (allowed ? request.continue() : request.abort()).catch(() => {});
    });

    // Set A4 viewport dimensions
    await page.setViewport({
      width: 794,
      height: 1123,
      deviceScaleFactor: 2,
    });

    // Load full HTML with network idle check for external Google fonts
    await page.setContent(html, {
      waitUntil: ["domcontentloaded", "networkidle0"],
      timeout: 30000,
    });

    // Ensure document fonts have loaded
    await page.evaluateHandle("document.fonts.ready");

    // Generate 100% true vector PDF using Chrome's native print engine
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: "0px",
        right: "0px",
        bottom: "0px",
        left: "0px",
      },
    });

    await browser.close();
    browser = null;

    const safeTitle = String(title || "Resume").replace(/[^a-zA-Z0-9_\- ]/g, "").trim().replace(/\s+/g, "_") || "Resume";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}.pdf"`);
    res.setHeader("Content-Length", Buffer.byteLength(pdfBuffer));

    return res.status(200).send(Buffer.from(pdfBuffer));
  } catch (error: any) {
    console.error("Headless Chrome PDF export error:", error);
    if (browser) {
      try {
        await browser.close();
      } catch (_) {}
    }
    return res.status(500).json({ error: "Failed to generate the PDF." });
  }
}
