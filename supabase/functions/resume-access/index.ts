// Says whether the signed-in person may download this resume (or open its
// recruiter view), and counts it when `commit` is true. Also opens the free tries.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getCallerId } from "../_shared/aiGuard.ts";
import { useFreeTry, useResume } from "../_shared/resumeUse.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const FORMATS = ["pdf", "docx", "txt", "md"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const userId = await getCallerId(req);
    if (!userId) return json({ error: "Unauthorized" }, 401);
    const { name, format, device, commit, kind, ref } = await req.json().catch(() => ({}));
    const recruiter = kind === "recruiter";
    const isTry = kind === "rewrite" || kind === "compare";
    if (!recruiter && !isTry && !FORMATS.includes(format)) return json({ error: "Unknown file type" }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if (isTry) {
      const { use_id: _tryId, ...answer } = await useFreeTry(admin, req, { userId, kind, ref, device, commit: commit === true });
      return json(answer);
    }
    const { use_id: _useId, ...access } = await useResume(admin, req, {
      userId, kind: recruiter ? "recruiter" : "download", format: recruiter ? undefined : format, name, device, commit: commit === true,
    });
    return json(access);
  } catch (error) {
    console.error("resume-access error:", error);
    return json({ error: "We couldn't check your downloads. Please try again." }, 500);
  }
});
