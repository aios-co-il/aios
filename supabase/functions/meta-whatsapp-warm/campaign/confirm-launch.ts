// confirm_and_launch: starts a mass send only with the exact Hebrew phrase and
// the exact number of pending recipients, so nobody launches one by accident.
import { reply } from "../respond.ts";
import type { WarmCall } from "../request/warm-call.ts";
import { countPending, findCampaign } from "./campaign-store.ts";
import { CONFIRM_PHRASE } from "./confirm-phrase.ts";

const LAUNCHABLE = ["draft", "paused", "failed"];

/** Sets a draft, paused or failed campaign running. */
export async function confirmAndLaunch(call: WarmCall): Promise<Response> {
  const { admin, body } = call;
  const campaignId = String(body.campaign_id ?? "");
  const phrase = String(body.confirm_phrase ?? "").trim();
  const confirmCount = Number(body.confirm_count ?? 0);
  if (!campaignId) {
    return reply({ error: "campaign_id_required" }, 400);
  }
  if (phrase !== CONFIRM_PHRASE) {
    return reply(
      {
        error: "confirm_phrase_mismatch",
        required: CONFIRM_PHRASE,
        hint: "הקלידו בדיוק: אני מאשר שליחת חימום",
      },
      400,
    );
  }

  const campaign = await findCampaign(admin, campaignId, call.tenantId);
  if (!campaign) {
    return reply({ error: "campaign_not_found" }, 404);
  }
  if (!LAUNCHABLE.includes(campaign.status)) {
    return reply(
      { error: `campaign_not_launchable_status_${campaign.status}` },
      400,
    );
  }

  const count = await countPending(admin, campaignId);
  if (confirmCount !== count) {
    return reply(
      {
        error: "confirm_count_mismatch",
        pending: count,
        provided: confirmCount,
        hint: `יש לאשר במפורש ${count} נמענים ממתינים`,
      },
      400,
    );
  }

  const { error } = await admin
    .from("wa_warm_campaigns")
    .update({
      status: "running",
      admin_confirmed_at: new Date().toISOString(),
      admin_confirm_phrase: phrase,
      started_at: campaign.started_at ?? new Date().toISOString(),
      last_error: null,
    })
    .eq("id", campaignId);
  if (error) {
    throw error;
  }

  return reply({
    success: true,
    campaign_id: campaignId,
    pending: count,
    note: "הקמפיין רץ. קראו ל-dispatch_batch שוב ושוב עד שאין pending (או השתמשו בכפתור ב-UI).",
  });
}
