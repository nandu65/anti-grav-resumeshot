import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { computeAtsScore } from "../_shared/atsScore.ts";
import { callAi } from "../_shared/aiClient.ts";
import { failedScanMessage, refundScan, toUsedScan } from "../_shared/scanRefund.ts";

const MAX_INPUT_CHARS = 50_000;
const REWRITE_LEVELS = ["light", "balanced", "aggressive"];
// Postgres can't store NUL characters, which some PDFs contain.
const cleanText = (value: unknown) => typeof value === "string" ? value.replace(/\u0000/g, "").trim() : "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let giveBackScan: (() => Promise<boolean>) | null = null;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    // Check everything before using a scan, so bad input can't fail after the AI has run.
    const body = await req.json().catch(() => null);
    const resume = cleanText(body?.resume);
    const jobDescription = cleanText(body?.jobDescription);
    const title = cleanText(body?.title);
    const rewriteLevel: string = REWRITE_LEVELS.includes(body?.rewriteLevel) ? body.rewriteLevel : "balanced";
    if (!resume || !jobDescription) {
      return new Response(JSON.stringify({ error: "Resume and job description are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (resume.length > MAX_INPUT_CHARS || jobDescription.length > MAX_INPUT_CHARS) {
      return new Response(JSON.stringify({ error: "The resume or job description is too long (50,000 characters at most)." }), {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Enforce monthly scan quota atomically
    const usedAt = new Date().toISOString();
    const { data: gate, error: gateErr } = await admin.rpc("consume_scan", { _user_id: userId });
    if (gateErr) {
      console.error("consume_scan error", gateErr);
      return new Response(JSON.stringify({ error: "Could not verify scan quota" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (gate && (gate as any).allowed === false) {
      const g = gate as any;
      const msg =
        g.reason === "limit_reached"
          ? `You've used all ${g.limit} scans on the ${g.plan} plan this month. Upgrade or wait for next month's reset.`
          : "Scan not allowed.";
      return new Response(
        JSON.stringify({ error: msg, code: g.reason, plan: g.plan, used: g.used, limit: g.limit }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    giveBackScan = () => refundScan(admin, userId, toUsedScan(gate, usedAt));

    const levelGuidance: Record<string, string> = {
      light: "LIGHT POLISH: Make minimal edits — fix grammar, add 1-2 missing keywords, slight rephrasing only. Preserve original voice.",
      balanced: "BALANCED REWRITE: Rewrite bullets with strong action verbs and metrics, weaving in JD keywords naturally. Ground every bullet strictly in the candidate's actual work — never invent responsibilities or suggest altering official job titles.",
      aggressive: "STRATEGIC ATS OPTIMIZATION: Maximize ATS keyword alignment through transferable competencies, strong action verbs, and quantifiable outcomes, while strictly preserving authentic job titles and factual grounding.",
    };
    const level = levelGuidance[rewriteLevel] ?? levelGuidance.balanced;

    const systemPrompt = `You are an expert ATS and resume optimization specialist. Analyze the resume against the job description and return structured tailoring advice as STRICT JSON. ${level}
CRITICAL TRUTHFULNESS & GROUNDING RULES:
1. Ground all recommendations in the candidate's authentic background.
2. NEVER suggest changing official job titles (e.g. do not change "Intern" to "Operations Intern" or "HR Intern" to "HR & Operations Intern").
3. NEVER invent tasks or industries the candidate never worked in (e.g. do not claim banking risk/clearing for an automotive manufacturing or restaurant internship).
4. Tailor via genuine transferable competencies (process adherence, client coordination, reporting, quantitative analysis, teamwork).
Be specific, actionable, and concise.
Return JSON with this schema:
{
  "ats_score": number (0-100),
  "company": string,
  "role": string,
  "missing_keywords": string[],
  "keyword_density": [{"keyword": string, "jd_count": number, "resume_count": number, "importance": "high"|"medium"|"low"}],
  "professional_summary": string,
  "improved_bullets": [{"original": string, "improved": string}],
  "skills_to_add": string[]
}`;

    const userPrompt = `RESUME:\n${resume}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nAnalyze the match and provide tailoring recommendations using the rewrite intensity above. Return JSON now.`;

    const aiResult = await callAi({
      systemPrompt,
      userPrompt,
      jsonMode: true,
      model: "gemini-3-flash-preview",
    });

    let analysis: any;
    try {
      analysis = JSON.parse(aiResult.content);
    } catch {
      throw new Error("AI returned invalid JSON analysis");
    }
    const hasAdvice = Boolean(analysis?.professional_summary) ||
      [analysis?.improved_bullets, analysis?.missing_keywords, analysis?.skills_to_add].some((list) => Array.isArray(list) && list.length > 0);
    if (!hasAdvice) throw new Error("AI returned an empty analysis");

    // Deterministic scoring engine — recomputes every time, so improved resumes raise the score.
    const scoring = computeAtsScore(resume, jobDescription);

    // Look up the user's previous score for the SAME job description (delta).
    const { data: prev } = await supabase
      .from("optimizations")
      .select("ats_score")
      .eq("user_id", userId)
      .eq("job_description", jobDescription)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const finalTitle =
      title ||
      [analysis.company, analysis.role].filter(Boolean).join(" – ") ||
      `Tailored ${new Date().toLocaleDateString()}`;

    const { data: opt, error: insertErr } = await supabase
      .from("optimizations")
      .insert({
        user_id: userId,
        resume_text: resume,
        job_description: jobDescription,
        rewrite_level: rewriteLevel,
        title: finalTitle,
        company: analysis.company || null,
        role: analysis.role || null,
        ats_score: scoring.ats_score,
        previous_ats_score: prev?.ats_score ?? null,
        recruiter_score: scoring.recruiter_score,
        score_breakdown: scoring.breakdown,
        recommendations: scoring.recommendations,
        missing_keywords: analysis.missing_keywords || [],
        keyword_density: analysis.keyword_density || [],
        professional_summary: analysis.professional_summary || "",
        improved_bullets: analysis.improved_bullets || [],
        skills_to_add: analysis.skills_to_add || [],
      })
      .select()
      .single();

    if (insertErr) {
      console.error("Insert error:", insertErr);
      throw insertErr;
    }

    return new Response(JSON.stringify({ optimization: opt }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-resume error:", e);
    const message = giveBackScan
      ? failedScanMessage(await giveBackScan())
      : "Something went wrong. Please try again.";
    return new Response(JSON.stringify({ error: message, code: "analysis_failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
