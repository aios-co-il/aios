// A message webhook: claimed once, read into its chat text, then stored on its
// group or on its private chat's contact.
import { handleContactMessage } from "../contact/handle-contact-message.ts";
import { handleGroupMessage } from "../group/handle-group-message.ts";
import { lastNineDigits } from "../phone-tail.ts";
import type { ClaimHolder } from "../request/handle-request.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { claimMessage } from "./claim-message.ts";
import type { InboundMessage } from "./inbound-message.ts";
import { inboundMessageText } from "./inbound-text.ts";
import { transcribeVoiceNote } from "./voice-note.ts";

/** Handles one incoming, phone-typed or API-echo message. */
export async function handleMessage(
  call: WebhookCall,
  claim: ClaimHolder,
): Promise<Response> {
  const claimed = await claimMessage(call, claim);
  if (claimed instanceof Response) {
    return claimed;
  }

  const { messageData, senderData } = call.webhookData;
  const phoneNumber = senderData.chatId.split("@")[0];
  const message: InboundMessage = {
    ...claimed,
    messageData,
    senderData,
    isGroup: senderData.chatId.endsWith("@g.us"),
    phoneNumber,
    sourcePhoneNumber:
      senderData.sender?.split("@")?.[0]?.replace(/\D/g, "") || null,
    normalizedPhone: lastNineDigits(phoneNumber),
    messageText:
      messageData.typeMessage === "audioMessage"
        ? await transcribeVoiceNote(call, messageData)
        : inboundMessageText(messageData),
  };

  if (message.isGroup) {
    return await handleGroupMessage(call, message);
  }
  return await handleContactMessage(call, message);
}
