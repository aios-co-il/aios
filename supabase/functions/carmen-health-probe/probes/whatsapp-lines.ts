import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  isLineGatewayRefusedError,
  lineGatewayUrl,
} from "../../_shared/wa-gateway/line-gateway-url.ts";
import type { CheckRow } from "../check-row.ts";
import { timedFetch } from "../timed-fetch.ts";

/** 4. WhatsApp gateway per tenant with an active Manus WA integration. */
export async function probeWhatsAppLines(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<void> {
  const { data: waIntegrations } = await supabase
    .from("tenant_integrations")
    .select("id, tenant_id, api_key, settings")
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .limit(10);
  for (const integ of waIntegrations ?? []) {
    const instanceId = (integ.settings as Record<string, unknown>)?.instance_id;
    if (!instanceId || !integ.api_key) {
      continue;
    }
    let gatewayBase: string;
    try {
      gatewayBase = lineGatewayUrl(integ.settings, undefined, {
        integrationId: integ.id,
      });
    } catch (error) {
      if (isLineGatewayRefusedError(error)) {
        rows.push({
          tenant_id: integ.tenant_id,
          service: "whatsapp",
          status: "warn",
          latency_ms: null,
          detail: `gateway_url refused: ${error.detail.reason}`,
        });
        continue;
      }
      throw error;
    }
    const res = await timedFetch(
      `${gatewayBase}/api/v1/instances/${instanceId}/status`,
      {
        headers: { "X-Api-Key": integ.api_key },
      },
    );
    rows.push({
      tenant_id: integ.tenant_id,
      service: "whatsapp",
      status: res.status === 200 ? "ok" : res.status === null ? "down" : "warn",
      latency_ms: res.latency,
      detail:
        res.status === null
          ? (res.error ?? "no response")
          : `HTTP ${res.status}`,
    });
  }
}
