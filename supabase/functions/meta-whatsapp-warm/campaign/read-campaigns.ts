// list_campaigns and get_campaign: the line's latest 30 campaigns, and one
// campaign with its latest 200 recipients.
import { reply } from "../respond.ts";
import type { WarmCall } from "../request/warm-call.ts";
import { findCampaign } from "./campaign-store.ts";

/** The line's latest campaigns in this org. */
export async function listCampaigns(call: WarmCall): Promise<Response> {
  const { data } = await call.admin
    .from("wa_warm_campaigns")
    .select(
      "id,name,status,stats,optin_template_name,audience_source,created_at,started_at,completed_at,daily_cap",
    )
    .eq("tenant_id", call.tenantId)
    .eq("integration_id", call.integrationId)
    .order("created_at", { ascending: false })
    .limit(30);
  return reply({ success: true, campaigns: data ?? [] });
}

/** One campaign of this org with its recipients. */
export async function getCampaign(call: WarmCall): Promise<Response> {
  const campaignId = String(call.body.campaign_id ?? "");
  const campaign = await findCampaign(call.admin, campaignId, call.tenantId);
  if (!campaign) {
    return reply({ error: "campaign_not_found" }, 404);
  }
  // tenant-scope: the campaign was read for this org above.
  const { data: recipients } = await call.admin
    .from("wa_warm_recipients")
    .select("id,phone,contact_name,status,error,sent_at,opted_in_at,attempts")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(200);
  return reply({ success: true, campaign, recipients: recipients ?? [] });
}
