// The Green API line that sends the notices: the sender's own active line,
// else any active line of the tenant. A line needs a token and an instance.
import type { DbClient } from "../../_shared/supabase-clients.ts";

export type GreenLine = { instanceId: string; apiToken: string };

/** The line to send on, or null when the tenant has none usable. */
export async function findGreenLine(
  db: DbClient,
  tenantId: unknown,
  senderId: string,
): Promise<GreenLine | null> {
  const { data: own } = await db
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", String(tenantId))
    .eq("user_id", senderId)
    .eq("integration_type", "green_api")
    .eq("is_active", true)
    .maybeSingle();
  const ownLine = usableLine(own);
  if (ownLine) {
    return ownLine;
  }
  const { data: tenantRow } = await db
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", String(tenantId))
    .eq("integration_type", "green_api")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return usableLine(tenantRow);
}

/** The row's instance and token, or null when either is missing. */
function usableLine(
  row: { api_key: string | null; settings: unknown } | null,
): GreenLine | null {
  const settings = row?.settings;
  const instanceId =
    settings && typeof settings === "object" && "instance_id" in settings
      ? settings.instance_id
      : undefined;
  if (!row?.api_key || !instanceId) {
    return null;
  }
  return { instanceId: String(instanceId), apiToken: row.api_key };
}
