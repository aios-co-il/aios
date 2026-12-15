// An agent's callback reply, back to the WhatsApp chat that asked for it (whatsapp-direct.ts).
import { postManusWaSend, senderAccepted } from "../whatsapp/manus-send.ts";
import {
  whatsAppReplyText,
  type WhatsAppReplyTarget,
} from "./whatsapp-direct-logic.ts";

/** Send an agent's callback reply back to the WhatsApp chat that asked for it. null = not a WhatsApp session. */
export async function deliverWhatsAppReply(
  sessionMetadata: unknown,
  tenantId: string,
  provider: string,
  content: string,
): Promise<boolean | null> {
  const target = (sessionMetadata as any)?.reply_whatsapp as
    WhatsAppReplyTarget | undefined;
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
