import { queueLeadMessage } from "./approval.ts";
import { sendToLead } from "./send.ts";
import type { AgentTurn } from "./turn.ts";

/** Sends the reply; returns why it did not go out, or null. */
export async function sendReply(
  { ctx, db, automation, lead, fetchImpl }: AgentTurn,
  message: string,
): Promise<string | null> {
  const sent = await sendToLead({
    db,
    tenantId: ctx.tenantId,
    line: automation.line,
    leadId: lead.id,
    phone: ctx.phoneNumber,
    message,
    fetchImpl,
  });
  return sent.sent ? null : (sent.error ?? sent.status);
}

/** Leaves the reply for a person to approve; returns why it could not, or null. */
export async function queueReply(
  { ctx, db, automation, lead }: AgentTurn,
  message: string,
): Promise<string | null> {
  try {
    await queueLeadMessage(
      "reply",
      {
        db,
        tenantId: ctx.tenantId,
        automation,
        lead,
        phone: ctx.phoneNumber,
        message,
      },
      Date.now(),
    );
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
