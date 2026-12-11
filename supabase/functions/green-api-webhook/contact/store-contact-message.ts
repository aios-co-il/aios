// A private chat's message is stored on its contact (or its number, when
// unknown), after an incoming message brings the chat back from hidden.
import { fetchWhatsAppAvatar } from "../green-api/api.ts";
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import type { ChatContact } from "./find-contact.ts";

/** Stores the message; true when the API send already stored it. */
export async function storeContactMessage(
  call: WebhookCall,
  message: InboundMessage,
  contact: ChatContact,
): Promise<{ echoMerged: boolean }> {
  const { supabaseClient, webhookData, tenantId, connectionUserId } = call;
  const { clientId, leadId } = contact;

  if (call.isIncoming) {
    await unhideChat(call, message, contact);
  }

  // An unknown contact's avatar is kept on the stored row.
  const senderProfileImage = await unknownContactAvatar(call, message, contact);
  const { _voiceResolve: voiceMetaForStore, ...webhookFields } = webhookData;
  const rawDataWithAvatar = {
    ...webhookFields,
    ...(senderProfileImage ? { senderProfileImage } : {}),
    ...(voiceMetaForStore ? { _voice: voiceMetaForStore } : {}),
  };

  const { data: savedRows, error: insertError } = await supabaseClient
    .from("chat_messages")
    .insert({
      client_id: clientId,
      lead_id: leadId,
      tenant_id: tenantId,
      message_text: message.messageText,
      direction: call.isOutgoing ? "outbound" : "inbound",
      channel: "whatsapp",
      provider: "green_api",
      sender_phone: message.phoneNumber,
      sender_name: message.senderData.senderName || null,
      is_blocked: false,
      connection_user_id: connectionUserId,
      raw_provider_data: rawDataWithAvatar,
    })
    .select("id");

  if (insertError) {
    console.error("❌ Failed to save message:", insertError);
    throw insertError;
  }
  // merge_green_api_send_echo dropped this echo.
  const echoMerged =
    message.isApiEcho && Array.isArray(savedRows) && savedRows.length === 0;
  return { echoMerged };
}

/** Removes the chat from hidden_chats: by contact, else by phone. */
async function unhideChat(
  call: WebhookCall,
  message: InboundMessage,
  { clientId, leadId }: ChatContact,
): Promise<void> {
  const query = call.supabaseClient
    .from("hidden_chats")
    .delete()
    .eq("tenant_id", call.tenantId);
  if (clientId) {
    await query.eq("client_id", clientId);
  } else if (leadId) {
    await query.eq("lead_id", leadId);
  } else {
    await query.eq("sender_phone", message.phoneNumber);
  }
}

/** The WhatsApp avatar of a number that is neither a client nor a lead. */
async function unknownContactAvatar(
  call: WebhookCall,
  message: InboundMessage,
  { clientId, leadId }: ChatContact,
): Promise<string | null> {
  if (clientId || leadId || !call.apiToken) {
    return null;
  }
  return await fetchWhatsAppAvatar(
    call.instanceId,
    call.apiToken,
    message.senderData.chatId,
  );
}
