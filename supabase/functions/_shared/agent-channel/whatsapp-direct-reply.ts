// An agent's callback reply, back to the WhatsApp chat that asked for it (whatsapp-direct.ts).
import { postManusWaSend, senderAccepted } from "../whatsapp/manus-send.ts";
import { z } from "npm:zod@3.25.76";
import { whatsAppReplyText } from "./whatsapp-direct-logic.ts";

/** Send an agent's callback reply back to the WhatsApp chat that asked for it. null = not a WhatsApp session. */
export async function deliverWhatsAppReply(
  sessionMetadata: unknown,
  tenantId: string,
  provider: string,
  content: string,
): Promise<boolean | null> {
  const target = replyMetadata.parse(sessionMetadata).reply_whatsapp;
  if (
    !target?.integration_id ||
    !target.phone_number ||
    !target.connection_user_id
  ) {
    return null;
  }
  // Back to the person who asked on the line, never a client: kept off client cards.
  const outcome = await postManusWaSend("staff_alert", {
    integrationId: target.integration_id,
    tenantId,
    phoneNumber: target.phone_number,
    senderUserId: target.connection_user_id,
    message: whatsAppReplyText(provider, content),
  });
  return senderAccepted(outcome);
}

// Preserve the stored identifiers on the sender's wire boundary; that handler
// owns their normalization and authorization, including legacy numeric phones.
const replyMetadata = z
  .object({
    reply_whatsapp: z
      .object({
        integration_id: z.unknown(),
        phone_number: z.unknown(),
        connection_user_id: z.unknown(),
      })
      .optional()
      .catch(undefined),
  })
  .catch({});
