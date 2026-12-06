import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiUsage } from "../_shared/aiUsage.ts";
import { callAi } from "../_shared/aiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").toLowerCase();
  const ipv4Parts = ip.split(".").map(Number);
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => !isNaN(p) && p >= 0 && p <= 255)) {
    const [b0, b1] = ipv4Parts;
    if (b0 === 0 || b0 === 10 || b0 === 127) return true;
    if (b0 === 169 && b1 === 254) return true;
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
    if (b0 === 192 && b1 === 168) return true;
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;
    if (b0 >= 224) return true;
    return false;
  }
  return (
    ip === "::1" ||
    ip === "::" ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    ip.startsWith("fe80") ||
    ip.startsWith("::ffff:127.") ||
    ip.startsWith("::ffff:10.") ||
    ip.startsWith("::ffff:192.168.") ||
    ip.startsWith("::ffff:169.254.")
  );
}

function validateSafeUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("URL credentials are not allowed");
  }
  const hostname = parsed.hostname.toLowerCase().trim();
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname === "0.0.0.0" ||
    hostname === "metadata.google.internal" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    isPrivateOrReservedIp(hostname)
  ) {
    throw new Error(`Blocked non-public URL destination: ${hostname}`);
  }
  return parsed;
}

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi, "[REDACTED]")
    .trim()
    .slice(0, 8000);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { url, optimizationId, company, role } = await req.json();

    let pageText = "";
    let validatedUrl: string | undefined;
    if (url) {
      const safeUrl = validateSafeUrl(String(url));
      validatedUrl = safeUrl.toString();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const r = await fetch(validatedUrl, {
          headers: { "User-Agent": "Mozilla/5.0 ResumeShot/1.0" },
          redirect: "manual",
          signal: controller.signal,
        });
        if (r.status >= 300 && r.status < 400) {
          const loc = r.headers.get("location");
          if (loc) validateSafeUrl(new URL(loc, validatedUrl).toString());
        }
        const ct = r.headers.get("content-type") || "";
        if (r.ok && (ct.includes("text/html") || ct.includes("text/plain"))) {
          const html = await r.text();
          pageText = sanitizeHtml(html.slice(0, 512_000));
        }
      } catch (e) {
        console.warn("Safe fetch failed:", e);
      } finally {
        clearTimeout(timeout);
      }
    }

    const startedAt = Date.now();
    const sysMsg = `You produce source-grounded company research briefs for job applicants. Return STRICT JSON only.
CRITICAL RULES:
- Never fabricate financial figures, dates, or source URLs.
- If no retrieved page content is provided, explicitly mark unverified details as unavailable rather than presenting guesses as verified facts.
Shape:
{
  "company_name": string,
  "summary": string,
  "mission": string,
  "recent_news": string[],
  "culture_values": string[],
  "values": string[],
  "interview_tips": string[],
  "talking_points": string[],
  "talkingPoints": string[],
  "questions": string[],
  "research_mode": "fetched_url_grounded" | "unverified_model_knowledge"
}`;

    const userMsg = `Company: ${String(company || "(unknown)").slice(0, 200)}\nRole: ${String(
      role || "(unspecified)"
    ).slice(0, 200)}\n${validatedUrl ? `Validated Source URL: ${validatedUrl}` : ""}\n\nPAGE CONTENT:\n${
      pageText || "(no retrieved page content — clearly note research limitations)"
    }\n\nProduce the JSON brief now.`;

    const aiResult = await callAi({
      systemPrompt: sysMsg,
      userPrompt: userMsg,
      jsonMode: true,
      model: "gemini-3-flash-preview",
      useSearchGrounding: !validatedUrl,
    });

    let brief: Record<string, unknown>;
    try {
      brief = JSON.parse(aiResult.content);
    } catch {
      throw new Error("AI returned invalid JSON brief");
    }

    const groundingSources = aiResult.groundingSources || [];
    const effectiveMode = validatedUrl
      ? "fetched_url_grounded"
      : groundingSources.length > 0
        ? "search_grounded"
        : "unverified_model_knowledge";
    brief.research_mode = effectiveMode;
    brief.grounding_sources = groundingSources;

    logAiUsage({
      userId: userData.user.id,
      feature: "company-brief",
      model: aiResult.model,
      inputTokens: aiResult.inputTokens,
      outputTokens: aiResult.outputTokens,
      tokenSource: "exact",
      durationMs: Date.now() - startedAt,
    });

    if (optimizationId) {
      await supabase
        .from("optimizations")
        .update({ company_brief: brief })
        .eq("id", optimizationId)
        .eq("user_id", userData.user.id);
    }

    return new Response(JSON.stringify({ brief }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("company-brief error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
