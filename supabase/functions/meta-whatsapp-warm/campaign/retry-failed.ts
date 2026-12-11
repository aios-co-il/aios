// retry_failed: requeues failed recipients and sets the campaign running,
// except failures Meta will repeat (engagement limits, payment issues).
import { reply } from "../respond.ts";
import type { WarmCall } from "../request/warm-call.ts";
import { refreshCampaignStats } from "./campaign-store.ts";

const NOT_RETRYABLE = /131049|131042|#200|מגבלת מעורבות|תשלום/;

/** Requeues the retryable failures and resumes the campaign. */
export async function retryFailed(call: WarmCall): Promise<Response> {
  const { admin, tenantId } = call;
  const campaignId = String(call.body.campaign_id ?? "");
  // tenant-scope: rows of a campaign id; the campaign update below is scoped.
  const { data: failed } = await admin
    .from("wa_warm_recipients")
    .select("id, error")
    .eq("campaign_id", campaignId)
    .eq("status", "failed");
  const retryable = (failed ?? []).filter(
    (r) => !NOT_RETRYABLE.test(String(r.error ?? "")),
  );
  if (retryable.length) {
    await admin
      .from("wa_warm_recipients")
      .update({ status: "pending", error: null })
      .in(
        "id",
        retryable.map((r) => r.id),
      );
  }
  await admin
    .from("wa_warm_campaigns")
    .update({ status: "running", last_error: null })
    .eq("id", campaignId)
    .eq("tenant_id", tenantId);
  await refreshCampaignStats(admin, campaignId);
  return reply({
    success: true,
    requeued: retryable.length,
    skipped_non_retryable: (failed?.length || 0) - retryable.length,
  });
}
