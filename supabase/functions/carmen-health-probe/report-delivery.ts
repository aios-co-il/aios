/**
 * The Sunday health digest goes to everyone the organization's Carmen reports
 * to (carmen_report_recipients, else its owners), like the pulse digest. With
 * nobody resolved it keeps claude-notify's own staff chain, as before AIO-260.
 * Someone each of several organizations reports to gets their digests in one
 * message, each under its organization's name.
 */

import {
  loadCarmenReportRecipients,
  warnListUnreachable,
} from "../_shared/carmen-report-recipients/load.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

type Db = Pick<DbClient, "from" | "rpc">;

/** One organization's digest. */
export type TenantDigest = { tenantId: string; name: string; digest: string };

/** Whether an organization's digest reached anyone. */
export type DigestOutcome = { tenantId: string; sent: boolean; error?: string };

const NOTHING_QUEUED = "claude_notify_david queued nothing";

/** Queues the digest to each report recipient; sent when any was queued. */
export async function deliverHealthDigest(
  supabase: Db,
  tenantId: string,
  digest: string,
): Promise<{ sent: boolean; error?: string }> {
  const [outcome] = await deliverHealthDigests(supabase, [
    { tenantId, name: "", digest },
  ]);
  return outcome.error
    ? { sent: outcome.sent, error: outcome.error }
    : { sent: outcome.sent };
}

/**
 * Queues each organization's digest to its report recipients, one message per
 * phone: a phone on several organizations' lists gets their digests together.
 * An organization is sent when any message carrying its digest was queued.
 */
export async function deliverHealthDigests(
  supabase: Db,
  digests: Array<TenantDigest>,
): Promise<Array<DigestOutcome>> {
  const outcomes = new Map<string, DigestOutcome>();
  const byPhone = new Map<string, Array<TenantDigest>>();
  for (const item of digests) {
    const report = await loadCarmenReportRecipients(supabase, item.tenantId);
    if (report.error) {
      outcomes.set(item.tenantId, {
        tenantId: item.tenantId,
        sent: false,
        error: report.error,
      });
      continue;
    }
    warnListUnreachable("carmen-health-probe", item.tenantId, report);
    outcomes.set(item.tenantId, {
      tenantId: item.tenantId,
      sent: false,
      error: NOTHING_QUEUED,
    });
    if (report.recipients.length === 0) {
      const queued = await queueHealthDigest(
        supabase,
        item.tenantId,
        item.digest,
        null,
      );
      markSent(outcomes, [item], queued);
      continue;
    }
    for (const recipient of report.recipients) {
      const list = byPhone.get(recipient.phone) ?? [];
      list.push(item);
      byPhone.set(recipient.phone, list);
    }
  }
  for (const [phone, items] of byPhone) {
    const queued = await queueHealthDigest(
      supabase,
      items[0].tenantId,
      combinedDigest(items),
      phone,
    );
    markSent(outcomes, items, queued);
  }
  return digests.map(
    (item) =>
      outcomes.get(item.tenantId) ?? {
        tenantId: item.tenantId,
        sent: false,
        error: NOTHING_QUEUED,
      },
  );
}

/** One digest as it is; several, each under its organization's name. */
function combinedDigest(items: Array<TenantDigest>): string {
  if (items.length === 1) {
    return items[0].digest;
  }
  return items.map((item) => `*${item.name}*\n${item.digest}`).join("\n\n");
}

/** Marks the organizations of a queued message as sent. */
function markSent(
  outcomes: Map<string, DigestOutcome>,
  items: Array<TenantDigest>,
  queued: boolean,
): void {
  if (!queued) {
    return;
  }
  for (const item of items) {
    outcomes.set(item.tenantId, { tenantId: item.tenantId, sent: true });
  }
}

/**
 * One private WhatsApp through claude-notify; logs and returns false on
 * failure. Without a phone (no p_chat_id) claude-notify picks the tenant's
 * staff chat.
 */
async function queueHealthDigest(
  supabase: Db,
  tenantId: string,
  message: string,
  phone: string | null,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("claude_notify_david", {
    p_message: message,
    p_tenant: tenantId,
    ...(phone ? { p_chat_id: phone } : {}),
  });
  if (error) {
    console.error(
      "[carmen-health-probe] claude_notify_david failed",
      tenantId,
      error.message,
    );
    return false;
  }
  return isQueued(data);
}

/** claude_notify_david returns jsonb `{ queued: true, request_id }`. */
function isQueued(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    "queued" in data &&
    data.queued === true
  );
}
