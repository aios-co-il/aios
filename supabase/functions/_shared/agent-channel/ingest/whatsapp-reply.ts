import type { ChannelProvider, ChannelSessionRow } from "../types.ts";
import { insertMessage, logChannelAction, serviceClient } from "../store.ts";
import { deliverWhatsAppReply } from "../whatsapp-direct-reply.ts";

export interface ReplyTarget {
  tenantId: string;
  conversationId: string;
  origin: ChannelProvider;
  content: string;
}

/** Send the reply back to the WhatsApp chat that asked, and record a failed send. */
export async function relayReplyToWhatsApp(
  sb: ReturnType<typeof serviceClient>,
  session: ChannelSessionRow,
  reply: ReplyTarget,
): Promise<void> {
  const { tenantId, origin } = reply;
  let delivered: boolean | null;
  let error: string | null = null;
  try {
    delivered = await deliverWhatsAppReply(
      session.metadata,
      tenantId,
      origin,
      reply.content,
    );
  } catch (e) {
    delivered = false;
    error = String((e as Error)?.message ?? e);
  }
  if (delivered !== false) {
    return;
  }
  console.error(
    "[agent-channel] whatsapp reply not delivered:",
    error ?? "send-manus-wa-message rejected",
  );
  await logChannelAction(sb, {
    tenantId,
    agentId: null,
    action: "whatsapp_reply_failed",
    status: "error",
    details: {
      conversation_id: reply.conversationId,
      session_id: session.id,
      origin,
      error,
    },
  });
  await insertMessage(sb, {
    tenant_id: tenantId,
    conversation_id: reply.conversationId,
    role: "system",
    speaker: "system",
    channel: origin,
    content: "⚠️ התשובה נשמרה כאן אבל לא נשלחה לוואטסאפ.",
    event_type: "system",
    correlation_id: session.id,
    metadata: { whatsapp_delivery: "failed" },
  });
}
