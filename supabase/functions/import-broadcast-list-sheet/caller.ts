// Who is calling import-broadcast-list-sheet and for which tenant: the service
// role (the sync cron) names the tenant in the body; a signed-in user may
// name it too, or falls back to their active tenant, and must belong to it.
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { isServiceKey } from "../_shared/timing-safe-equal.ts";
import { corsHeaders, json } from "./http.ts";

/** The resolved tenant (undefined when none was found), or a 401 or 403 response. */
export async function resolveCallerTenant(
  req: Request,
  bodyTenantId: string | undefined,
): Promise<{ tenantId: string | undefined } | Response> {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "");
  if (isServiceKey(token, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!)) {
    return { tenantId: bodyTenantId };
  }
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    },
  );
  const {
    data: { user },
  } = await userClient.auth.getUser(token);
  if (!user) {
    return json({ error: "unauthorized" }, 401);
  }
  const tenantId = bodyTenantId || (await activeTenantId(userClient, user.id));
  if (!tenantId) {
    return { tenantId: undefined };
  }
  // The import writes with the service role, so only for a tenant the caller belongs to.
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const refused = await refuseUnlessTenantMember(
    admin,
    tenantId,
    user.id,
    corsHeaders,
  );
  return refused ?? { tenantId };
}

/** The user's active tenant, read under their own RLS. */
async function activeTenantId(
  userClient: SupabaseClient,
  userId: string,
): Promise<string | undefined> {
  const { data: at } = await userClient
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", userId)
    .maybeSingle();
  return at?.tenant_id;
}
