/** The tenant's lead statuses by label and by key, lower-cased and trimmed. */
import type { ImportCaller } from "./caller.ts";

/** label or key -> status_key, from the tenant's lead_statuses. */
export async function loadStatusMappings(
  supabaseAdmin: ImportCaller["admin"],
  tenantId: string,
): Promise<Record<string, string>> {
  const { data: tenantStatuses } = await supabaseAdmin
    .from("lead_statuses")
    .select("status_key, label")
    .eq("tenant_id", tenantId);
  const statusMappings: Record<string, string> = {};
  if (tenantStatuses) {
    for (const status of tenantStatuses) {
      statusMappings[status.label.toLowerCase().trim()] = status.status_key;
      statusMappings[status.status_key.toLowerCase().trim()] =
        status.status_key;
    }
  }
  return statusMappings;
}
