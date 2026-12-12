/**
 * Who is importing: the signed-in user from the Authorization header, the
 * tenant (from the request, else the user's first tenant), which the user
 * must belong to, and the Google key the sheet read needs.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { corsHeaders, respond } from "./respond.ts";

/** The service-role client the import writes with. */
function adminClient(url: string, key: string) {
  return createClient(url, key);
}

export type ImportCaller = {
  userId: string;
  tenantId: string;
  admin: ReturnType<typeof adminClient>;
  googleApiKey: string;
};

/** The caller, or the answer that refuses the request. */
export async function resolveCaller(
  req: Request,
  requestTenantId: unknown,
): Promise<ImportCaller | Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return respond({ error: "Authorization required" }, 401);
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL") as string;
  const googleApiKey = Deno.env.get("GOOGLE_API_KEY");
  if (!googleApiKey) {
    return respond({ error: "Google API key not configured" }, 500);
  }
  const supabaseUser = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY") as string,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await supabaseUser.auth.getUser();
  if (userError || !user) {
    return respond({ error: "Invalid user token" }, 401);
  }
  let tenantId = requestTenantId;
  if (!tenantId) {
    const { data: tenantUser } = await supabaseUser
      .from("tenant_users")
      .select("tenant_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    tenantId = tenantUser?.tenant_id;
  }
  if (!tenantId) {
    return respond({ error: "Tenant ID is required" }, 400);
  }
  // Service role for the writes, only for a tenant the caller belongs to.
  const admin = adminClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") as string,
  );
  const refused = await refuseUnlessTenantMember(
    admin,
    tenantId,
    user.id,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }
  return { userId: user.id, tenantId: tenantId as string, admin, googleApiKey };
}
