import { staffAlertSender } from "../staff-alert/sender.ts";
import type { DbClient } from "../supabase-clients.ts";
import {
  postWaSend,
  SEND_MANUS_FN,
  type WaSendOutcome,
} from "../whatsapp/send-result.ts";
import type { LeadLine } from "./automation.ts";

/** The outcome's error when the lead got the message and the chat does not show it. */
export const SENT_NOT_IN_CHAT = "sent_but_not_saved_in_chat";

/** What a send to a lead needs: the org, its own line, and the lead's phone. */
export type LeadSend = {
  db: DbClient;
  tenantId: string;
  line: LeadLine;
  leadId: string;
  phone: string;
  message: string;
  fetchImpl: typeof fetch;
};

/**
 * Sends one WhatsApp to the org's lead from the org's own line, through send-manus-wa-message, so
 * the client send guard, the Staging guard and the chat record all apply. There is no other line to
 * fall back to. The send is stamped "carmen" with no asker, so the guard refuses it for a phone
 * that is a client's. A sent message the chat lacks comes back as sent with an error.
 */
export async function sendToLead(send: LeadSend): Promise<WaSendOutcome> {
  const senderUserId = await lineSender(send.db, send.tenantId, send.line);
  if (!senderUserId) {
    return {
      sent: false,
      status: "failed",
      error: "the line has no owner and the org has none to send as",
      providerMessageId: null,
      httpStatus: null,
    };
  }
  const sent = await postWaSend({
    fetchImpl: send.fetchImpl,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    functionName: SEND_MANUS_FN,
    sendKind: "carmen",
    body: {
      tenantId: send.tenantId,
      senderUserId,
      integrationId: send.line.id,
      leadId: send.leadId,
      phoneNumber: send.phone,
      message: send.message,
    },
  });
  if (!sent.notInChat) {
    return sent;
  }
  // The lead has it, so it is not sent again; whoever reads the outcome must know the chat lacks it.
  console.error("[lead-agent] sent, but not saved in the chat", {
    leadId: send.leadId,
  });
  return { ...sent, error: SENT_NOT_IN_CHAT };
}

/** The org member the line sends as: its owner, else the org's owner. */
export async function lineSender(
  db: DbClient,
  tenantId: string,
  line: LeadLine,
): Promise<string | null> {
  return await (
    await staffAlertSender({ supabase: db, tenantId })
  )(line);
}
