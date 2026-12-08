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

/** WhatsApp keeps a message readable up to about this length. */
const MAX_WHATSAPP_CHARS = 3_500;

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
  return await sendCarmenReplyViaActionStep({
    supabase: sb,
    automationId,
    tenantId: target.tenant_id,
    connectionUserId: target.connection_user_id,
    chatId: target.chat_id,
    phoneNumber: target.phone_number || "",
    isGroup: target.is_group,
    message:
      text.length > MAX_WHATSAPP_CHARS
        ? `${text.slice(0, MAX_WHATSAPP_CHARS)}…`
        : text,
    sendRef: target.phone_number,
  });
}
