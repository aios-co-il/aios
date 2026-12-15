// pause_campaign: stops a running campaign; dispatch_batch then refuses it.
import { reply } from "../respond.ts";
import type { WarmCall } from "../request/warm-call.ts";

/** Pauses the org's campaign if it is running. */
export async function pauseCampaign(call: WarmCall): Promise<Response> {
  const campaignId = String(call.body.campaign_id ?? "");
  await call.admin
    .from("wa_warm_campaigns")
    .update({ status: "paused" })
    .eq("id", campaignId)
    .eq("tenant_id", call.tenantId)
    .eq("status", "running");
  return reply({ success: true });
}
