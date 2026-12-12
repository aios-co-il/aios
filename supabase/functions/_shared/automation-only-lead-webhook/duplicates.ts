/** Whether this lead alert was already handled, by lock, recent run or receipt. */
import { asRecord } from "./record.ts";
import { leadAlertContentKey } from "./alert-key.ts";
import { type AutomationOnlyLeadResult, duplicateLead } from "./types.ts";

/**
 * Holds a 90-second lock on the tenant's content key, then looks for the
 * same lead among the automation's successful runs of the last 90 seconds,
 * then records the receipt (unique per tenant, source and external id).
 * Returns the duplicate answer, or null when the alert should run.
 */
export async function alreadyHandled(
  supabase: any,
  lead: {
    tenantId: string;
    automationId: string;
    contentKey: string;
    receipt: Record<string, unknown>;
  },
): Promise<AutomationOnlyLeadResult | null> {
  const { data: contentLockAcquired, error: contentLockError } =
    await supabase.rpc("try_acquire_manychat_destination_lock", {
      p_destination_key: `leadalert:${lead.tenantId}:${lead.contentKey}`,
      p_ttl_seconds: 90,
    });
  if (!contentLockError && contentLockAcquired === false) {
    return duplicateLead("recent_identical_lead");
  }

  const recentCutoff = new Date(Date.now() - 90_000).toISOString();
  const { data: recentRuns } = await supabase
    .from("automation_logs")
    .select("payload")
    .eq("automation_id", lead.automationId)
    .eq("success", true)
    .gte("triggered_at", recentCutoff)
    .order("triggered_at", { ascending: false })
    .limit(15);
  const recentIdenticalRun = (recentRuns || []).some((row: any) => {
    const p = asRecord(row.payload);
    return (
      leadAlertContentKey({
        clientPhone: String(p.client_phone ?? p.recipient_phone ?? ""),
        leadName: String(p.lead_name ?? p.contact_name ?? ""),
        leadPhone: String(p.lead_phone ?? p.phone ?? ""),
        leadEmail: String(p.lead_email ?? p.email ?? ""),
      }) === lead.contentKey
    );
  });
  if (recentIdenticalRun) {
    return duplicateLead("recent_identical_lead");
  }

  const { error: receiptError } = await supabase
    .from("lead_notification_events")
    .insert(lead.receipt);
  if (receiptError?.code === "23505") {
    return duplicateLead("already_processed");
  }
  if (receiptError) {
    throw receiptError;
  }
  return null;
}
