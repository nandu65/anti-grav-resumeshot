// Fetch a job posting URL and extract a clean job description using Gemini.
import { getCallerId, isUnderHourlyLimit } from "../_shared/aiGuard.ts";
import { isPrivateOrReservedIp } from "../_shared/safeUrl.ts";
import { logAiUsage, estimateTokens } from "../_shared/aiUsage.ts";

const MAX_IMPORTS_PER_HOUR = 30;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function validateSafeUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }

  // 1. Enforce http / https protocols
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}. Only http: and https: are allowed.`);
  }

  const hostname = parsed.hostname.toLowerCase().trim().replace(/\.$/, "");

  // 2. Reject obvious internal names and localhost
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "0.0.0.0" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan")
  ) {
    throw new Error("Access to local/internal hostnames is prohibited.");
  }

  // 3. Direct IP check
  if (isPrivateOrReservedIp(hostname)) {
    throw new Error("Access to private, link-local, or cloud metadata IP ranges is prohibited.");
  }

  return parsed;
}

async function fetchSafeJobHtml(initialUrl: string): Promise<string> {
  let currentUrl = validateSafeUrl(initialUrl).href;
  const maxRedirects = 3;
  let redirectCount = 0;
  const timeoutMs = 9000;
  const maxBytes = 2 * 1024 * 1024; // 2MB limit

  while (redirectCount <= maxRedirects) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const resp = await fetch(currentUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        redirect: "manual",
        signal: controller.signal,
      });
      clearTimeout(timeout);

      // Handle redirects securely by re-validating the target URL against SSRF rules
      if ([301, 302, 303, 307, 308].includes(resp.status)) {
        const location = resp.headers.get("location");
        if (!location) throw new Error("Redirect response missing Location header");
        const nextUrl = new URL(location, currentUrl).href;
        currentUrl = validateSafeUrl(nextUrl).href;
        redirectCount++;
        continue;
      }

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      // Stream body up to maxBytes to protect against response bombs
      if (!resp.body) return "";
      const reader = resp.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.length;
          if (totalBytes > maxBytes) {
            reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }

      const total = new Uint8Array(Math.min(totalBytes, maxBytes));
      let offset = 0;
      for (const chunk of chunks) {
        if (offset + chunk.length > total.length) {
          total.set(chunk.subarray(0, total.length - offset), offset);
          break;
        }
        total.set(chunk, offset);
        offset += chunk.length;
      }

      return new TextDecoder("utf-8").decode(total);
    } catch (err: any) {
      clearTimeout(timeout);
      throw err;
    }
  }

  throw new Error("Too many redirects");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const callerId = await getCallerId(req);
    if (!callerId) {
      return new Response(JSON.stringify({ error: "Please sign in to import a job link." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!(await isUnderHourlyLimit(callerId, "jd-from-url", MAX_IMPORTS_PER_HOUR))) {
      return new Response(JSON.stringify({ error: "You've imported a lot of job links. Please try again in an hour, or paste the job description." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { url } = await req.json();
    if (!url || typeof url !== "string" || !/^https?:\/\//i.test(url)) {
      return new Response(JSON.stringify({ error: "Provide a valid http(s) URL" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let html = "";
    try {
      html = await fetchSafeJobHtml(url);
    } catch (netErr: any) {
      const isTimeout = netErr?.name === "AbortError" || netErr?.name === "TimeoutError" || netErr?.message?.includes("timeout");
      const isSsrf = netErr?.message?.includes("prohibited") || netErr?.message?.includes("Unsupported protocol");
      let msg = "Could not connect to the specified URL. Please check the link or paste the job description text directly.";
      if (isTimeout) {
        msg = "The job site took too long to respond. Many job boards (LinkedIn, Indeed) block external automated fetchers. Please copy and paste the job description text directly.";
      } else if (isSsrf) {
        msg = `Blocked request: ${netErr.message}`;
      } else if (netErr?.message?.startsWith("HTTP")) {
        msg = `Could not fetch job posting (${netErr.message}). The site may require login or block automated scrapers. Please paste the job description text directly.`;
      }
      return new Response(JSON.stringify({ error: msg }), {
        status: isSsrf ? 400 : 422,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    let text = stripHtml(html);
    if (text.length < 200) {
      return new Response(JSON.stringify({ error: "Page had no readable content. Paste the JD manually." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // Cap to keep costs low
    if (text.length > 20000) text = text.slice(0, 20000);

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      // Fallback: return raw stripped text
      return new Response(JSON.stringify({ jobDescription: text, title: null, company: null, source: "raw" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const prompt = `From the raw web page text below, extract ONLY the job description. Remove navigation, cookie banners, ads, "similar jobs", footers, and application forms. Preserve responsibilities, requirements, skills, tech stack, benefits. Return strict JSON: {"title": string|null, "company": string|null, "jobDescription": string}. Keep jobDescription as plain text with newlines between sections.\n\nPAGE TEXT:\n${text}`;

    const startedAt = Date.now();
    const gr = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
    });
    if (!gr.ok) {
      const errText = await gr.text();
      console.error("Gemini error", gr.status, errText);
      return new Response(JSON.stringify({ jobDescription: text, title: null, company: null, source: "raw" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const gj = await gr.json();
    const raw = gj?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { parsed = { jobDescription: text }; }

    // Log usage
    const usage = gj?.usageMetadata ?? {};
    await logAiUsage({
      userId: callerId,
      feature: "jd-from-url",
      model: "gemini-flash-latest",
      inputTokens: usage.promptTokenCount ?? estimateTokens(prompt),
      outputTokens: usage.candidatesTokenCount ?? estimateTokens(raw),
      tokenSource: usage.promptTokenCount != null ? "exact" : "estimated",
      durationMs: Date.now() - startedAt,
    });

    return new Response(JSON.stringify({
      title: parsed.title ?? null,
      company: parsed.company ?? null,
      jobDescription: parsed.jobDescription ?? text,
      source: "gemini",
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("jd-from-url error", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
