import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { inspectLineGatewaySettings } from "../../_shared/wa-gateway/gateway-config-preflight.ts";
import type { CheckRow } from "../check-row.ts";

/** Flags Manus lines whose settings.gateway_url cannot be used (host allowlist drift). */
export async function probeWhatsAppGatewayConfig(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<void> {
  const { data: integrations } = await supabase
    .from("tenant_integrations")
    .select("tenant_id, settings, id")
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .limit(50);

  for (const integ of integrations ?? []) {
    const issue = inspectLineGatewaySettings(integ.settings);
    if (!issue) {
      continue;
    }
    rows.push({
      tenant_id: integ.tenant_id,
      service: "whatsapp_gateway_config",
      status: "warn",
      latency_ms: null,
      detail: JSON.stringify({
        integration_id: integ.id,
        ...issue,
      }).slice(0, 500),
    });
    console.error("[wa-gateway-preflight] line gateway misconfigured", {
      tenant_id: integ.tenant_id,
      integration_id: integ.id,
      code: issue.code,
      configured_host: issue.configured_host,
    });
  }
}
