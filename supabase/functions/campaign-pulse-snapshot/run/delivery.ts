/* eslint-disable @typescript-eslint/no-explicit-any */
import { warnListUnreachable } from "../../_shared/carmen-report-recipients/load.ts";
import { deliverReportDigest } from "../report-digest.ts";
import type { RunFlags } from "./flags.ts";
import type { loadOrgReport } from "./org-report.ts";
import { deliverScopedPulse } from "./scoped-pulse.ts";

/** What one org's run delivered. */
export type PulseDelivery = {
  sent: boolean;
  deliveryClaimed: boolean;
  scopedDeliveries: Array<any>;
};

/**
 * Delivers the run's pulse when it was asked for and claimed: the full digest
 * to everyone the org's Carmen reports to, then the scoped messages. A
 * delivery that reached nobody frees the day's claim for a later run.
 */
export async function deliverPulse(input: {
  supabase: any;
  tenantId: string;
  setting: any;
  flags: RunFlags;
  org: Awaited<ReturnType<typeof loadOrgReport>>;
  instantAlertsSent: number;
  snapshots: Array<any>;
  digest: string;
  dashboardUrl: string;
}): Promise<PulseDelivery> {
  const { supabase, tenantId, setting, flags, org } = input;
  const deliveryClaimed = await claimDelivery(
    supabase,
    tenantId,
    setting,
    flags,
  );
  const scopedDeliveries: Array<any> = [];
  if (deliveryClaimed || input.instantAlertsSent > 0) {
    warnListUnreachable("campaign-pulse", tenantId, org.report);
  }
  if (!deliveryClaimed) {
    return { sent: false, deliveryClaimed, scopedDeliveries };
  }
  const reportDigest = await deliverReportDigest({
    tenantId,
    recipients: org.report.recipients,
    digest: input.digest,
    queue: org.queueToPhone,
    previewOnly: flags.previewOnlyDelivery,
    campaignerName: flags.campaignerNameFilter,
  });
  scopedDeliveries.push(...reportDigest.entries);
  const scoped = await deliverScopedPulse({ ...input, reportDigest });
  scopedDeliveries.push(...scoped.entries);
  const sent = reportDigest.sent || scoped.sent;
  if (!sent) {
    await supabase
      .from("tenant_heartbeat_settings")
      .update({ campaign_pulse_last_sent_at: null })
      .eq("tenant_id", tenantId);
  }
  return { sent, deliveryClaimed, scopedDeliveries };
}

/** Whether this run may deliver: a manual trigger, or the day's claim. */
async function claimDelivery(
  supabase: any,
  tenantId: string,
  setting: any,
  flags: RunFlags,
): Promise<boolean> {
  if (!(flags.deliveryRequested && setting.campaign_pulse_enabled)) {
    return false;
  }
  if (flags.manualDeliveryBypass) {
    return true;
  }
  const claim = await supabase.rpc("claim_campaign_pulse_delivery", {
    p_tenant_id: tenantId,
  });
  if (claim.error) {
    console.error(
      "Failed to claim campaign pulse delivery:",
      claim.error.message,
    );
  }
  return claim.data === true && !claim.error;
}
