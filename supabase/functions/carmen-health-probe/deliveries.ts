import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CheckRow } from "./check-row.ts";
import { buildTenantHealthDigest } from "./digest/tenant-digest.ts";
import { deliverHealthDigests, type TenantDigest } from "./report-delivery.ts";

/** One tenant's digest delivery result. */
export interface DigestDelivery {
  tenant_id: string;
  sent: boolean;
  error?: string;
}

/**
 * Sends the health digest to each tenant with the campaign pulse on, once per
 * claim, one message per recipient (deliverHealthDigests); a tenant whose
 * digest reached nobody has its claim cleared so the next run retries.
 */
export async function deliverDigests(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<Array<DigestDelivery>> {
  const deliveries: Array<DigestDelivery> = [];
  const digests: Array<TenantDigest> = [];
  const { data: deliverySettings } = await supabase
    .from("tenant_heartbeat_settings")
    .select("tenant_id, tenants(name)")
    .eq("campaign_pulse_enabled", true);
  for (const setting of deliverySettings || []) {
    const claim = await supabase.rpc("claim_health_digest_delivery", {
      p_tenant_id: setting.tenant_id,
    });
    if (claim.error || claim.data !== true) {
      continue;
    }
    try {
      digests.push({
        tenantId: setting.tenant_id,
        name: setting.tenants?.name ?? "",
        digest: await buildTenantHealthDigest(
          supabase,
          setting.tenant_id,
          rows,
        ),
      });
    } catch (error) {
      await clearClaim(supabase, setting.tenant_id);
      deliveries.push({
        tenant_id: setting.tenant_id,
        sent: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  // The typed service client: the delivery reads the report recipients.
  const outcomes = await deliverHealthDigests(serviceClient(), digests);
  for (const outcome of outcomes) {
    deliveries.push({
      tenant_id: outcome.tenantId,
      sent: outcome.sent,
      ...(outcome.error ? { error: outcome.error } : {}),
    });
    if (!outcome.sent) {
      await clearClaim(supabase, outcome.tenantId);
    }
  }
  return deliveries;
}

/** Frees the tenant's claim so the next run retries its digest. */
async function clearClaim(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<void> {
  const { error } = await supabase
    .from("tenant_heartbeat_settings")
    .update({ health_digest_last_sent_at: null })
    .eq("tenant_id", tenantId);
  if (error) {
    console.error(
      "[carmen-health-probe] clearing the digest claim failed",
      tenantId,
      error.message,
    );
  }
}
