// Who is calling import-broadcast-list-sheet and for which tenant: the service
// role (the sync cron) names the tenant in the body; a signed-in user may
// name it too, or falls back to their active tenant.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { isServiceKey } from "../_shared/timing-safe-equal.ts";
import { json } from "./http.ts";

/** The resolved tenant (undefined when none was found) or a 401 response. */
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
  if (bodyTenantId) {
    return { tenantId: bodyTenantId };
  }
  const { data: at } = await userClient
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return { tenantId: at?.tenant_id };
}
