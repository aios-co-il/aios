import type { Caller } from "../caller.ts";
import { json } from "../responses.ts";

/** "status": the caller's Ahrefs integration and whether it is active. */
export async function ahrefsStatus(c: Caller): Promise<Response> {
  const { data: integration } = await c.supabase
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", c.tenantId)
    .eq("integration_type", "ahrefs")
    .eq("user_id", c.userId)
    .maybeSingle();
  return json({ connected: !!integration?.is_active, integration });
}

/** "disconnect": marks the caller's Ahrefs integration inactive. */
export async function disconnectAhrefs(c: Caller): Promise<Response> {
  await c.supabase
    .from("tenant_integrations")
    .update({ is_active: false })
    .eq("tenant_id", c.tenantId)
    .eq("integration_type", "ahrefs")
    .eq("user_id", c.userId);
  return json({ success: true, message: "Disconnected from Ahrefs" });
}
