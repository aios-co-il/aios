/**
 * The WhatsApp half of a project's answer (aios#1624): sent to the chat the request came from,
 * with a note in the conversation when the send fails.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { insertMessage } from "../_shared/agent-channel/store.ts";
import type { ProjectRequest } from "./request.ts";

/**
 * Sends the answer to the WhatsApp chat the request came from. A failed send is noted in the
 * conversation, where the answer is already saved.
 */
export async function answerOnWhatsApp(
  sb: DbClient,
  send: (
    sb: DbClient,
    target: CarmenWaNotify,
    text: string,
  ) => Promise<boolean>,
  request: ProjectRequest,
  text: string,
  logger: Pick<Console, "error">,
): Promise<"sent" | "failed" | "none"> {
  if (!request.reply_whatsapp) {
    return "none";
  }
  let sent = false;
  try {
    sent = await send(sb, request.reply_whatsapp, text);
  } catch (error) {
    logger.error(
      `[carmen-project-reply] WhatsApp send for ${request.id} failed:`,
      error instanceof Error ? error.message : String(error),
    );
  }
  if (sent) {
    return "sent";
  }

  logger.error(`[carmen-project-reply] WhatsApp answer ${request.id} not sent`);
  await insertMessage(sb, {
    tenant_id: request.tenant_id,
    conversation_id: request.conversation_id,
    role: "system",
    speaker: "system",
    channel: "claude",
    content: "⚠️ התשובה נשמרה כאן אבל לא נשלחה לוואטסאפ.",
    event_type: "system",
    metadata: { whatsapp_delivery: "failed", project_request_id: request.id },
  });
  return "failed";
}
