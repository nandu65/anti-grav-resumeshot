import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export interface AdminAuthResult {
  error: string | null;
  status: number;
  user: any | null;
  adminClient: any | null;
}

/**
 * Validates request authorization and ensures caller possesses the 'admin' role
 * strictly in the authoritative public.user_roles database table.
 * Never relies on hardcoded developer emails or spoofable email headers.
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

  // Authoritative RBAC: Verify 'admin' role in public.user_roles table
  const { data: roleData, error: roleErr } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (roleErr || !roleData || roleData.role !== "admin") {
    return { error: "Forbidden: Administrator privileges required", status: 403, user, adminClient };
  }

  return { error: null, status: 200, user, adminClient };
}
