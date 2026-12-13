import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CheckRow } from "./check-row.ts";
import { buildTenantHealthDigest } from "./digest/tenant-digest.ts";
import { deliverHealthDigest } from "./report-delivery.ts";

/** One tenant's digest delivery result. */
export interface DigestDelivery {
  tenant_id: string;
  sent: boolean;
  error?: string;
}

/**
 * Sends the health digest to each tenant with the campaign pulse on, once per
 * claim; a failed send clears the claim so the next run retries.
 */
export async function deliverDigests(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<Array<DigestDelivery>> {
  const deliveries: Array<DigestDelivery> = [];
  const { data: deliverySettings } = await supabase
    .from("tenant_heartbeat_settings")
    .select("tenant_id")
    .eq("campaign_pulse_enabled", true);
  for (const setting of deliverySettings || []) {
    const claim = await supabase.rpc("claim_health_digest_delivery", {
      p_tenant_id: setting.tenant_id,
    });
    if (claim.error || claim.data !== true) {
      continue;
    }
    try {
      const digest = await buildTenantHealthDigest(
        supabase,
        setting.tenant_id,
        rows,
      );
      // The typed service client: the delivery reads the report recipients.
      const { sent, error } = await deliverHealthDigest(
        serviceClient(),
        setting.tenant_id,
        digest,
      );
      deliveries.push({
        tenant_id: setting.tenant_id,
        sent,
        ...(error ? { error } : {}),
      });
      if (!sent) {
        await supabase
          .from("tenant_heartbeat_settings")
          .update({ health_digest_last_sent_at: null })
          .eq("tenant_id", setting.tenant_id);
      }
    } catch (error) {
      await supabase
        .from("tenant_heartbeat_settings")
        .update({ health_digest_last_sent_at: null })
        .eq("tenant_id", setting.tenant_id);
      deliveries.push({
        tenant_id: setting.tenant_id,
        sent: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return deliveries;
}
