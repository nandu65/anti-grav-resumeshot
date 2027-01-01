// ATS scoring engine: deterministic ATS evaluation using unified computeAtsScore algorithm
// with Gemini for high-leverage textual suggestions.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { getCallerId, isUnderHourlyLimit } from "../_shared/aiGuard.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiUsage, estimateTokens } from "../_shared/aiUsage.ts";
import { computeAtsScore } from "../_shared/atsScore.ts";
import { appearsIn, realMissingKeywords } from "../_shared/factCheck.ts";
import { refundScan, toUsedScan } from "../_shared/scanRefund.ts";

const MAX_AI_SCORES_PER_HOUR = 30;
const MAX_INPUT_LENGTH = 50_000;
/** What people without a paid plan or resume see. The rest is only counted. */
const FREE_MISSING = 2;
const FREE_IMPROVEMENTS = 1;

interface Score {
  score: number;
  recruiter_score: number;
  breakdown: unknown;
  matched_keywords: string[];
  missing_keywords: string[];
  improvements: string[];
}

function toAnswer(result: Score, full: boolean) {
  const counts = { full, missing_count: result.missing_keywords.length, improvements_count: result.improvements.length };
  if (full) return { ...result, ...counts };
  // A suggestion can name the keywords that are only counted, so pick one that doesn't.
  const hidden = result.missing_keywords.slice(FREE_MISSING).map((k) => k.toLowerCase());
  const open = result.improvements.filter((tip) => !hidden.some((k) => tip.toLowerCase().includes(k)));
  return {
    score: result.score,
    recruiter_score: result.recruiter_score,
    matched_keywords: result.matched_keywords,
    missing_keywords: result.missing_keywords.slice(0, FREE_MISSING),
    improvements: open.slice(0, FREE_IMPROVEMENTS),
    ...counts,
  };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are a strict, deterministic ATS (Applicant Tracking System) and senior technical recruiter.

Your job: score a resume against a job description from 0-100.

DETERMINISM RULES (critical):
- The SAME resume + SAME job description MUST always produce the SAME score.
- Score is a function of measurable signals only — do not vary by mood, phrasing, or randomness.
- Use the rubric below precisely.

SCORING RUBRIC (total 100):
1. Keyword & skill match (40 pts) — count required hard skills, tools, technologies, certifications named in the JD that appear (case-insensitive, stem-matched) in the resume. Score = (matched / total_required) * 40.
2. Experience relevance (20 pts) — does the resume show experience in the same role family, domain, and seniority the JD asks for? Years of experience match.
3. Quantified impact (15 pts) — bullets contain numbers, %, $, scale, time saved, users impacted.
4. Action verbs & clarity (10 pts) — bullets start with strong verbs (Led, Built, Launched, Reduced, Drove, Shipped).
5. Structure & ATS-readability (10 pts) — clear sections (Summary, Experience, Skills, Education), no tables/images implied, scannable bullets.
6. Education / certification fit (5 pts) — meets stated education or cert requirements.

Round the final score to the nearest integer.

Return ONLY valid JSON (no markdown fences, no commentary) in this exact shape:
{
  "score": <integer 0-100>,
  "matched_keywords": [<string>, ...],   // 6-15 important JD terms found in the resume
  "missing_keywords": [<string>, ...],   // 6-15 important JD terms NOT in the resume
  "improvements": [<string>, ...]        // exactly 5 specific, actionable improvements ranked by impact
}`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let giveBackScan: (() => Promise<boolean>) | null = null;
  try {
    const { resume, jobDescription, preview } = await req.json();
    if (!resume || !jobDescription) {
      return new Response(
        JSON.stringify({ error: "Both 'resume' and 'jobDescription' are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (typeof resume !== "string" || typeof jobDescription !== "string" || resume.length > MAX_INPUT_LENGTH || jobDescription.length > MAX_INPUT_LENGTH) {
      return new Response(
        JSON.stringify({ error: "The resume and job description must be text under 50,000 characters each." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Always compute deterministic ATS score based on uniform scoring rubric
    const computed = computeAtsScore(resume, jobDescription);

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    // Visitors and samples get a short answer that costs nothing. Everyone else uses a resume check.
    const callerId = preview === true ? null : await getCallerId(req);
    let full = false;
    if (callerId) {
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const usedAt = new Date().toISOString();
      const { data: gate, error: gateError } = await admin.rpc("consume_scan", { _user_id: callerId });
      if (gateError) throw new Error(`consume_scan: ${gateError.message}`);
      if (!gate?.allowed) {
        return new Response(
          JSON.stringify({
            error: ["pro", "max"].includes(gate?.plan) ? "You've used all your resume checks for now." : "You've used all your resume checks for now. ₹49 adds 3 more and one resume, paid once.",
            code: gate?.reason,
          }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      giveBackScan = () => refundScan(admin, callerId, toUsedScan(gate, usedAt));
      full = gate.plan !== "free";
      if (!full) {
        const { data: passes, error: passError } = await admin.rpc("valid_resume_passes", { _user_id: callerId });
        if (passError) throw new Error(`valid_resume_passes: ${passError.message}`);
        full = (passes ?? []).length > 0;
      }
    }
    const useAi = Boolean(GEMINI_API_KEY && callerId) && (await isUnderHourlyLimit(callerId!, "ats-score", MAX_AI_SCORES_PER_HOUR));
    if (!GEMINI_API_KEY || !useAi) {
      return new Response(
        JSON.stringify(toAnswer({
          score: computed.ats_score,
          recruiter_score: computed.recruiter_score,
          breakdown: computed.breakdown,
          matched_keywords: computed.matched_keywords.slice(0, 15),
          missing_keywords: computed.missing_top_keywords.slice(0, 15),
          improvements: computed.recommendations,
        }, full)),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userPrompt = `=== JOB DESCRIPTION ===
${jobDescription}

=== RESUME ===
${resume}

Apply the rubric strictly and return the JSON.`;

    const geminiModel = Deno.env.get("GEMINI_MODEL") || "gemini-3-flash-preview";
    const geminiUrl =
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;

    const startedAt = Date.now();
    let parsed: any = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      const geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0,
            topP: 0,
            topK: 1,
            responseMimeType: "application/json",
            responseSchema: {
              type: "object",
              properties: {
                score: { type: "integer" },
                matched_keywords: { type: "array", items: { type: "string" } },
                missing_keywords: { type: "array", items: { type: "string" } },
                improvements: { type: "array", items: { type: "string" } },
              },
              required: ["score", "matched_keywords", "missing_keywords", "improvements"],
            },
          },
        }),
      });
      clearTimeout(timeoutId);

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const usage = data?.usageMetadata ?? {};
        const inputTokens = usage.promptTokenCount ?? estimateTokens(SYSTEM_PROMPT + userPrompt);
        const outputTokens = usage.candidatesTokenCount ?? estimateTokens(
          data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ?? ""
        );

        await logAiUsage({
          userId: callerId,
          feature: "ats-score",
          model: geminiModel,
          inputTokens, outputTokens,
          tokenSource: usage.promptTokenCount != null ? "exact" : "estimated",
          durationMs: Date.now() - startedAt,
        });

        const text =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ??
          data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ??
          "";

        try {
          parsed = JSON.parse(text);
        } catch {
          const match = text.match(/\{[\s\S]*\}/);
          if (match) {
            try { parsed = JSON.parse(match[0]); } catch { /* ignore */ }
          }
        }
      }
    } catch (fetchErr) {
      console.warn("Gemini fetch warning in ats-score, falling back to computed score:", fetchErr);
    }

    // Blend deterministic score with Gemini's tailored insights if available
    const matchedKws = Array.isArray(parsed?.matched_keywords) && parsed.matched_keywords.length > 0
      ? parsed.matched_keywords.filter((k: unknown) => typeof k === "string" && appearsIn(k, resume)).slice(0, 15)
      : computed.matched_keywords.slice(0, 15);

    const missingKws = Array.isArray(parsed?.missing_keywords) && parsed.missing_keywords.length > 0
      ? realMissingKeywords(parsed.missing_keywords, resume, jobDescription).slice(0, 15)
      : computed.missing_top_keywords.slice(0, 15);

    const improvements = Array.isArray(parsed?.improvements) && parsed.improvements.length > 0
      ? parsed.improvements.slice(0, 5)
      : computed.recommendations;

    const result = {
      score: computed.ats_score, // Strictly deterministic & unified
      recruiter_score: computed.recruiter_score,
      breakdown: computed.breakdown,
      matched_keywords: matchedKws,
      missing_keywords: missingKws,
      improvements: improvements,
    };

    return new Response(JSON.stringify(toAnswer(result, full)), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ats-score error", e);
    if (giveBackScan) await giveBackScan();
    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
