import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-bootstrap-secret",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const bootstrapSecret = Deno.env.get("ADMIN_BOOTSTRAP_SECRET");
    const reqSecret = req.headers.get("x-bootstrap-secret");
    if (bootstrapSecret && reqSecret !== bootstrapSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized bootstrap access" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminEmail = Deno.env.get("ADMIN_EMAIL");
    const adminPassword = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");

    if (!adminEmail || !adminPassword) {
      return new Response(
        JSON.stringify({ error: "ADMIN_EMAIL and ADMIN_BOOTSTRAP_PASSWORD must be configured in environment secrets" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // SEC-02 Lockout: Verify if an administrator is already provisioned in public.user_roles.
    // If an administrator exists, the bootstrap endpoint is locked to prevent unauthorized resets.
    const { count: existingAdminCount, error: countErr } = await admin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    if (countErr) throw countErr;
    if (existingAdminCount && existingAdminCount > 0) {
      return new Response(
        JSON.stringify({ error: "Bootstrap endpoint locked: Administrator account is already provisioned" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find existing user by listing (paginated search)
    let targetUserId: string | null = null;
    let page = 1;
    while (page <= 20) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      const found = data.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase());
      if (found) { targetUserId = found.id; break; }
      if (data.users.length < 200) break;
      page++;
    }

    if (targetUserId) {
      const { error } = await admin.auth.admin.updateUserById(targetUserId, {
        password: adminPassword,
        email_confirm: true,
      });
      if (error) throw error;
    } else {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
      });
      if (createErr) throw createErr;
      targetUserId = created.user?.id || null;
    }

    if (!targetUserId) {
      throw new Error("Failed to resolve or create admin user ID");
    }

    // Assign authoritative 'admin' role in public.user_roles
    const { error: roleInsertErr } = await admin
      .from("user_roles")
      .upsert({ user_id: targetUserId, role: "admin" }, { onConflict: "user_id,role" });

    if (roleInsertErr) throw roleInsertErr;

    return new Response(
      JSON.stringify({ status: "provisioned", user_id: targetUserId, role: "admin" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
