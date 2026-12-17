/**
 * Sends a project's answer to the WhatsApp chat its request came from, through the Carmen
 * automation that serves that chat: the same line and route run-agent-task uses for a
 * subagent's result.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import {
  findCarmenSessionAutomation,
  sendCarmenReplyViaActionStep,
} from "../carmen.ts";

import {
  formatWhatsAppOutbound,
  rememberWhatsAppOutboundEcho,
  splitWhatsAppSegments,
} from "../whatsapp-channel/outbound.ts";

/** The Carmen automation that serves the chat, or null. */
export async function chatAutomationId(
  sb: DbClient,
  target: CarmenWaNotify,
): Promise<string | null> {
  return (
    target.automation_id ||
    (
      await findCarmenSessionAutomation(sb, target.tenant_id, null, {
        isGroup: target.is_group,
        chatId: target.chat_id,
        phoneNumber: target.phone_number,
      })
    )?.id ||
    null
  );
}

/** Sends the text to the chat; false when no automation serves it or the send failed. */
export async function sendWhatsAppAnswer(
  sb: DbClient,
  target: CarmenWaNotify,
  text: string,
): Promise<boolean> {
  const automationId = await chatAutomationId(sb, target);
  if (!automationId) {
    console.error(
      `[project-routes] no Carmen automation serves chat ${target.chat_id}`,
    );
    return false;
  }
  const formatted = formatWhatsAppOutbound(text, null);
  let sent = false;
  for (const segment of splitWhatsAppSegments(formatted)) {
    rememberWhatsAppOutboundEcho({
      tenantId: target.tenant_id,
      chatKey: target.chat_id,
      message: segment,
    });
    sent = await sendCarmenReplyViaActionStep({
      supabase: sb,
      automationId,
      tenantId: target.tenant_id,
      connectionUserId: target.connection_user_id,
      chatId: target.chat_id,
      phoneNumber: target.phone_number || "",
      isGroup: target.is_group,
      message: segment,
      sendRef: target.phone_number,
    });
    if (!sent) {
      return false;
    }
  }
  return sent;
}
