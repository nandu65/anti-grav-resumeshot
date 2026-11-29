import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export interface AdminAuthResult {
  error: string | null;
  status: number;
  user: any | null;
  adminClient: any | null;
}

/**
 * Validates request authorization and ensures caller possesses the 'admin' role
 * in public.user_roles or matches the configured ADMIN_EMAIL environment variable.
 * Never relies on hardcoded developer emails.
 */
export async function verifyAdmin(req: Request): Promise<AdminAuthResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return { error: "Unauthorized: Missing authorization header", status: 401, user: null, adminClient: null };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

  if (!supabaseUrl || !serviceKey || !anonKey) {
    return { error: "Server configuration error", status: 500, user: null, adminClient: null };
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) {
    return { error: "Unauthorized: Invalid or expired session", status: 401, user: null, adminClient: null };
  }

  const adminClient = createClient(supabaseUrl, serviceKey);

  // 1. Primary RBAC: Check public.user_roles for 'admin' role
  const { data: roleData } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  // 2. Secondary fallback: Check configured environment variable
  const envAdminEmail = Deno.env.get("ADMIN_EMAIL");
  const isEmailAdmin = envAdminEmail && user.email
    ? user.email.toLowerCase() === envAdminEmail.toLowerCase().trim()
    : false;

  if (!roleData && !isEmailAdmin) {
    return { error: "Forbidden: Administrator privileges required", status: 403, user, adminClient };
  }

  return { error: null, status: 200, user, adminClient };
}
