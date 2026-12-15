// dispatch_batch: sends the next few pending recipients of a running campaign,
// within the daily cap, and completes the campaign when none are left.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { WarmCall } from "../request/warm-call.ts";
import {
  completeCampaign,
  countPending,
  findCampaign,
  refreshCampaignStats,
  type Campaign,
} from "./campaign-store.ts";
import {
  sendRecipient,
  spaceSends,
  type SendResult,
} from "./send-recipient.ts";

const SENT_STATUSES = ["sent", "delivered", "read", "opted_in", "thanked"];

/** Sends one throttled batch (at most 10). */
export async function dispatchBatch(call: WarmCall): Promise<Response> {
  const { admin, body } = call;
  const campaignId = String(body.campaign_id ?? "");
  const campaign = await findCampaign(admin, campaignId, call.tenantId);
  if (!campaign) {
    return reply({ error: "campaign_not_found" }, 404);
  }
  if (campaign.status !== "running") {
    return reply({ error: `campaign_not_running_${campaign.status}` }, 400);
  }

  const remainingToday = await leftToday(admin, campaign);
  if (remainingToday <= 0) {
    return reply({
      success: true,
      sent: 0,
      paused_daily_cap: true,
      note: "הגעתם לתקרת היום. המשיכו מחר או העלו daily_cap בזהירות.",
    });
  }

  const batchSize = Math.min(
    Number(body.batch_size ?? 5) || 5,
    remainingToday,
    10,
  );
  // tenant-scope: the campaign was read for this org above.
  const { data: pending } = await admin
    .from("wa_warm_recipients")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(batchSize);
  if (!pending?.length) {
    await completeCampaign(admin, campaignId);
    const stats = await refreshCampaignStats(admin, campaignId);
    return reply({ success: true, sent: 0, completed: true, stats });
  }

  const results: Array<SendResult> = [];
  for (const recipient of pending) {
    results.push(await sendRecipient(call, campaign, recipient));
    await spaceSends(campaign);
  }

  const stats = await refreshCampaignStats(admin, campaignId);
  const stillPending = await countPending(admin, campaignId);
  if (!stillPending) {
    await completeCampaign(admin, campaignId);
  }
  return reply({
    success: true,
    results,
    stats,
    pending_left: stillPending || 0,
    completed: !stillPending,
  });
}

/** Sends left under the daily cap (default 80) since UTC midnight. */
async function leftToday(admin: DbClient, campaign: Campaign): Promise<number> {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  // tenant-scope: the campaign was read for this org by the caller.
  const { count: sentToday } = await admin
    .from("wa_warm_recipients")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campaign.id)
    .gte("sent_at", dayStart.toISOString())
    .in("status", SENT_STATUSES);
  return Math.max(0, (campaign.daily_cap || 80) - (sentToday || 0));
}
