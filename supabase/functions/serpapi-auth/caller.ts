import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Db } from "./db.ts";
import { json } from "./responses.ts";

/** The signed-in caller, or the 401 response to send. */
export async function callerUser(
  req: Request,
  supabaseUrl: string,
): Promise<{ id: string } | Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "No authorization header" }, 401);
  }
  const anonClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await anonClient.auth.getUser();
  if (userError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }
  return user;
}

/** The caller's tenant: their active tenant, else their first tenant_users row, else null. */
export async function callerTenantId(
  db: Db,
  userId: string,
): Promise<string | null> {
  const { data: activeTenant } = await db
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", userId)
    .single();
  if (activeTenant?.tenant_id) {
    return activeTenant.tenant_id;
  }
  const { data: tenantUser } = await db
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .single();
  return tenantUser?.tenant_id ? tenantUser.tenant_id : null;
}
