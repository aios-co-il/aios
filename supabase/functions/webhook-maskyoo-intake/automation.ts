/** Starts the tenant's automations for a Maskyoo lead. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Invokes trigger-automation with one trigger and its data. */
export async function triggerAutomation(
  supabase: SupabaseClient,
  triggerType: string,
  tenantId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await supabase.functions.invoke("trigger-automation", {
    body: { trigger_type: triggerType, tenant_id: tenantId, data },
  });
}
