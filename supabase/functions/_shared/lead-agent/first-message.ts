import { loadOutboundApprovalRequired } from "../carmen/approvals/load-outbound-setting.ts";
import type { DbClient } from "../supabase-clients.ts";
import { toGatewayPhone } from "../telephony/phone.ts";
import { findLeadAutomations } from "./automation.ts";
import { deliver, type Delivery } from "./deliver.ts";
import {
  firstMessageText,
  skipReason,
  type FirstMessageResult,
} from "./greeting.ts";
import { loadLead } from "./lead.ts";

/**
 * Sends a new lead the sales agent's opening message: the exact text the org wrote, once per lead,
 * from the org's own gateway line. While the org asks to approve sends, the message waits in its
 * approval queue instead. The lead is read again by the org's id, so an event that names another
 * org's lead sends nothing. Throws when a read or the claim fails.
 */
export async function sendFirstMessage(
  db: DbClient,
  event: { tenantId: string; leadId: string },
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<FirstMessageResult> {
  const { tenantId, leadId } = event;
  const automation = (await findLeadAutomations(db, tenantId)).find(
    (candidate) => candidate.firstMessage,
  );
  if (!automation?.firstMessage) {
    return "off";
  }
  const lead = await loadLead(db, tenantId, leadId);
  if (!lead?.phone) {
    return "not_an_open_lead";
  }
  const greeting: Delivery = {
    db,
    tenantId,
    automation,
    lead,
    phone: toGatewayPhone(lead.phone),
    message: firstMessageText(automation.firstMessage, lead.contact_name),
    fetchImpl,
  };
  // Read before the claim: a failed read must not leave the lead marked and unwritten.
  const needsApproval = await loadOutboundApprovalRequired(db, tenantId);
  const refused =
    (await skipReason(greeting, now)) ?? (await claimLead(greeting, now));
  if (refused) {
    console.log("[lead-agent] no first message", { leadId, reason: refused });
    return refused;
  }
  return await deliver("first", greeting, needsApproval, now, () =>
    releaseLead(greeting),
  );
}

/** Marks the lead as greeted, once: a second event for the same lead finds it taken. */
async function claimLead(
  { db, tenantId, lead }: Delivery,
  now: number,
): Promise<"already_greeted" | null> {
  const { data, error } = await db
    .from("leads")
    .update({ agent_first_message_at: new Date(now).toISOString() })
    .eq("id", lead.id)
    .eq("tenant_id", tenantId)
    .is("agent_first_message_at", null)
    .select("id");
  if (error) {
    throw new Error(`lead agent: claim: ${error.message}`);
  }
  return data.length ? null : "already_greeted";
}

/** Takes the mark back after the draft could not be queued, so the next event tries again. */
async function releaseLead({ db, tenantId, lead }: Delivery): Promise<void> {
  const { error } = await db
    .from("leads")
    .update({ agent_first_message_at: null })
    .eq("id", lead.id)
    .eq("tenant_id", tenantId);
  if (error) {
    console.error("[lead-agent] first message claim not released", {
      leadId: lead.id,
      error: error.message,
    });
  }
}
