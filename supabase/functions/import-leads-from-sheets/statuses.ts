/** Pipeline stage mappings by label and key (lower-cased and trimmed). */
import type { ImportCaller } from "./caller.ts";

/** label or key -> stage_key, from the tenant's active lead_pipeline_stages. */
export async function loadStatusMappings(
  supabaseAdmin: ImportCaller["admin"],
  tenantId: string,
): Promise<Record<string, string>> {
  const { data: tenantStages } = await supabaseAdmin
    .from("lead_pipeline_stages")
    .select("stage_key, label")
    .eq("tenant_id", tenantId)
    .eq("is_active", true);
  const statusMappings: Record<string, string> = {};
  if (tenantStages) {
    for (const stage of tenantStages) {
      statusMappings[stage.label.toLowerCase().trim()] = stage.stage_key;
      statusMappings[stage.stage_key.toLowerCase().trim()] = stage.stage_key;
    }
  }
  return statusMappings;
}
