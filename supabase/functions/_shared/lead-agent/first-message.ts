import { loadOutboundApprovalRequired } from "../carmen/approvals/load-outbound-setting.ts";
import { logCarmenAutomationRun } from "../carmen/whatsapp-session/run-log.ts";
import type { DbClient } from "../supabase-clients.ts";
import { toGatewayPhone } from "../telephony/phone.ts";
import { queueLeadMessage } from "./approval.ts";
import { findLeadAutomations } from "./automation.ts";
import {
  firstMessageText,
  skipReason,
  type FirstMessageResult,
  type Greeting,
} from "./greeting.ts";
import { loadLead } from "./lead.ts";
import { sendToLead } from "./send.ts";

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
  const greeting: Greeting = {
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
  return needsApproval
    ? await queueForApproval(greeting, now)
    : await send(greeting, now);
}

/** Marks the lead as greeted, once: a second event for the same lead finds it taken. */
async function claimLead(
  { db, tenantId, lead }: Greeting,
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

async function queueForApproval(
  greeting: Greeting,
  now: number,
): Promise<"queued"> {
  await queueLeadMessage("first", greeting, now);
  await logGreeting(greeting, "ממתין לאישור", null, now);
  return "queued";
}

async function send(
  greeting: Greeting,
  now: number,
): Promise<"sent" | "failed"> {
  const { db, tenantId, automation, lead, phone, message } = greeting;
  const sent = await sendToLead({
    db,
    tenantId,
    line: automation.line,
    leadId: lead.id,
    phone,
    message,
    fetchImpl: greeting.fetchImpl,
  });
  await logGreeting(greeting, message, sent.sent ? null : sent.error, now);
  if (!sent.sent) {
    // Not retried: after a timeout the message may already have reached the lead.
    console.error("[lead-agent] first message not sent", {
      leadId: lead.id,
      status: sent.status,
      error: sent.error,
    });
    return "failed";
  }
  return "sent";
}

/** Shows the outcome in the automation's run history. */
async function logGreeting(
  { db, automation, lead, phone }: Greeting,
  response: string,
  error: string | null,
  startedAt: number,
): Promise<void> {
  await logCarmenAutomationRun(
    db,
    automation.id,
    !error,
    {
      source: "carmen_session",
      mode: "started",
      chat_id: `${phone}@c.us`,
      phone,
      sender_name: lead.contact_name,
      message: "ליד חדש",
      is_group: false,
    },
    response,
    error,
    startedAt,
  );
}
