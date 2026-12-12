// The tenant of the ManyChat line the webhook URL names (?integration=<id>):
// every lookup and write of the event stays inside that tenant.
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The active ManyChat line's tenant, or null when the URL names none. */
export async function lineTenant(
  admin: DbClient,
  req: Request,
): Promise<string | null> {
  const integrationId = new URL(req.url).searchParams.get("integration");
  if (!integrationId) {
    return null;
  }
  // tenant-scope: the line is found by its id; its tenant_id is what scopes the event.
  const { data, error } = await admin
    .from("tenant_integrations")
    .select("tenant_id")
    .eq("id", integrationId)
    .eq("integration_type", "manychat")
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.tenant_id ?? null;
}
