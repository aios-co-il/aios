import { tenantCanUseIntegration } from "../../_shared/auth/tenant-access.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/**
 * The active Green API or Manus line a step names, or null when no active
 * line has that id. The line must belong to the automation's own tenant (the
 * automations row, never the request) or be shared with it
 * (tenant_can_use_integration); another org's line throws, so an automation
 * never sends through it and never falls back to a different line instead.
 */
export async function loadNamedLine(
  supabase: Pick<DbClient, "from" | "rpc">,
  integrationId: string,
  automationTenantId: string | null,
) {
  const { data: line, error } = await supabase
    .from("tenant_integrations")
    .select(
      "id, tenant_id, api_key, settings, user_id, integration_type, instance_id",
    )
    // tenant-scope: a line shared with the automation's tenant belongs to another tenant; checked below.
    .eq("id", integrationId)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`WhatsApp line lookup failed: ${error.message}`);
  }
  if (!line) {
    return null;
  }
  if (automationTenantId && line.tenant_id === automationTenantId) {
    return line;
  }
  if (
    automationTenantId &&
    (await tenantCanUseIntegration(supabase, automationTenantId, line.id))
  ) {
    return line;
  }
  console.error("[trigger-automation] step names another tenant's line", {
    integrationId,
    automationTenantId,
  });
  throw new Error("חיבור ה-WhatsApp שנבחר שייך לארגון אחר");
}
