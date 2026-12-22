import { logCarmenAutomationRun } from "../carmen/whatsapp-session/run-log.ts";
import {
  queueLeadMessage,
  type LeadDraft,
  type LeadMessageKind,
} from "./approval.ts";
import type { LeadAutomation } from "./automation.ts";
import { sendToLead } from "./send.ts";

/** One message the agent starts itself (not an answer), ready to go. */
export type Delivery = LeadDraft & {
  automation: LeadAutomation;
  fetchImpl: typeof fetch;
};

/** Which message it was, in the automation's run history. */
const RUN_LABELS: Record<Exclude<LeadMessageKind, "reply">, string> = {
  first: "ליד חדש",
  follow_up: "פולואפ לליד שלא ענה",
  meeting: "תזכורת לפגישה",
};

type StartedKind = keyof typeof RUN_LABELS;

/**
 * Sends a message the agent starts itself, or leaves it in the org's approval queue, and logs it in
 * the automation's run history. The caller has already claimed it on the lead, so a failed send is
 * not retried: after a timeout the message may have reached the lead.
 */
export async function deliver(
  kind: StartedKind,
  delivery: Delivery,
  needsApproval: boolean,
  now: number,
): Promise<"queued" | "sent" | "failed"> {
  const { db, tenantId, automation, lead, phone, message } = delivery;
  if (needsApproval) {
    await queueLeadMessage(kind, delivery, now);
    await logDelivery(kind, delivery, { response: "ממתין לאישור" }, now);
    return "queued";
  }
  const sent = await sendToLead({
    db,
    tenantId,
    line: automation.line,
    leadId: lead.id,
    phone,
    message,
    fetchImpl: delivery.fetchImpl,
  });
  const error = sent.sent ? null : sent.error;
  await logDelivery(kind, delivery, { response: message, error }, now);
  if (!sent.sent) {
    console.error(`[lead-agent] ${kind} message not sent`, {
      leadId: lead.id,
      status: sent.status,
      error,
    });
    return "failed";
  }
  return "sent";
}

/** Shows the outcome in the automation's run history. */
export async function logDelivery(
  kind: StartedKind,
  { db, automation, lead, phone }: Omit<Delivery, "message">,
  outcome: { response?: string; error?: string | null },
  startedAt: number,
): Promise<void> {
  await logCarmenAutomationRun(
    db,
    automation.id,
    !outcome.error,
    {
      source: "carmen_session",
      mode: "started",
      chat_id: `${phone}@c.us`,
      phone,
      sender_name: lead.contact_name,
      message: RUN_LABELS[kind],
      is_group: false,
    },
    outcome.response,
    outcome.error,
    startedAt,
  );
}
