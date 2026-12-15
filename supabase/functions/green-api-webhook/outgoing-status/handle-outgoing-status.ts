// outgoingMessageStatus: a message typed on the phone (not sent by the API)
// is stored here, from its content fetched with getMessage. The first status
// of a message stores it; later statuses find it and stop.
import type { Json } from "../../_shared/database.types.ts";
import { fetchMessageContent } from "../green-api/api.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { lastNineDigits } from "../phone-tail.ts";
import { jsonResponse } from "../respond.ts";
import { extractMessageText } from "../status-message-text.ts";
import { storePhoneSentContactMessage } from "./store-contact.ts";
import { storePhoneSentGroupMessage } from "./store-group.ts";

/** A message typed on the phone, ready to store. */
export type PhoneSentMessage = {
  chatId: string;
  phoneNumber: string;
  normalizedPhone: string;
  messageText: string;
  combinedRawData: Json;
};

/** Stores the message an outgoingMessageStatus names, once. */
export async function handleOutgoingStatus(
  call: WebhookCall,
): Promise<Response> {
  const { supabaseClient, webhookData, tenantId, connectionUserId } = call;
  const { apiToken, instanceId } = call;
  const sendByApi = webhookData.sendByApi;
  const idMessage = webhookData.idMessage;
  const chatId = webhookData.chatId;

  // Only process if NOT sent by API (i.e., sent directly from WhatsApp)
  if (sendByApi === true) {
    return jsonResponse({ received: true });
  }

  if (!idMessage || !chatId) {
    return jsonResponse({ received: true });
  }

  // Check if we already have this message (prevent duplicates from multiple status updates)
  const existingQuery = supabaseClient
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", tenantId);
  const scopedExistingQuery =
    connectionUserId === null
      ? existingQuery.is("connection_user_id", null)
      : existingQuery.eq("connection_user_id", connectionUserId);
  const { data: existingMessage } = await scopedExistingQuery
    .eq("raw_provider_data->>idMessage", idMessage)
    .maybeSingle();

  if (existingMessage) {
    return jsonResponse({ received: true, duplicate: true });
  }

  // Fetch the actual message content using getMessage API
  if (!apiToken) {
    console.error("❌ No API token available to fetch message content");
    return jsonResponse({ error: "No API token" }, 500);
  }

  const messageContent = await fetchMessageContent(
    instanceId,
    apiToken,
    chatId,
    idMessage,
  );

  // A message whose content cannot be fetched is still stored, as "[הודעה]".
  const typeMessage = messageContent?.typeMessage || "unknown";
  const messageText = messageContent
    ? extractMessageText(messageContent, typeMessage)
    : "[הודעה]";

  const phoneNumber = chatId.split("@")[0];
  const message: PhoneSentMessage = {
    chatId,
    phoneNumber,
    normalizedPhone: lastNineDigits(phoneNumber),
    messageText,
    combinedRawData: {
      ...webhookData,
      fetchedMessageContent: messageContent,
      idMessage: idMessage,
    },
  };

  if (chatId.endsWith("@g.us")) {
    return await storePhoneSentGroupMessage(call, message);
  }
  return await storePhoneSentContactMessage(call, message);
}
