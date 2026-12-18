// A message typed on the phone in a group is stored as the connected
// account's outbound message, unless the group is blocked.
import { resolveGroupParticipantPhone } from "../../_shared/carmen-group-sender.ts";
import { createGroup } from "../group/create-group.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { jsonResponse } from "../respond.ts";
import type { PhoneSentMessage } from "./handle-outgoing-status.ts";

/** Stores the phone-typed group message; never mirrors it (see below). */
export async function storePhoneSentGroupMessage(
  call: WebhookCall,
  message: PhoneSentMessage,
): Promise<Response> {
  const { supabaseClient, webhookData, tenantId, connectionUserId, selfWid } =
    call;
  const { chatId: groupChatId, phoneNumber, messageText } = message;

  const { data: existingGroup } = await supabaseClient
    .from("whatsapp_groups")
    .select("id, is_blocked")
    .eq("tenant_id", tenantId)
    .eq("group_chat_id", groupChatId)
    .maybeSingle();

  const groupId = existingGroup?.id ?? (await createGroup(call, groupChatId));

  let blockedContact: { id: string } | null = null;
  if (connectionUserId) {
    const { data } = await supabaseClient
      .from("blocked_contacts")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("connection_user_id", connectionUserId)
      .eq("group_id", groupId)
      .maybeSingle();
    blockedContact = data;
  }

  if (blockedContact || existingGroup?.is_blocked) {
    return jsonResponse({ success: true, blocked: true });
  }

  // Save group message — participant is the connected account on manual outbound.
  const statusParticipantPhone = resolveGroupParticipantPhone({
    groupChatId,
    phoneNumber,
    sourcePhoneNumber: selfWid?.split("@")[0]?.replace(/\D/g, "") || null,
    senderWid: webhookData?.senderData?.sender || selfWid,
    selfWid,
    isOutgoing: true,
  });
  const { error: insertError } = await supabaseClient
    .from("chat_messages")
    .insert({
      group_id: groupId,
      tenant_id: tenantId,
      connection_user_id: connectionUserId,
      message_text: messageText,
      direction: "outbound",
      channel: "whatsapp",
      provider: "green_api",
      sender_phone: statusParticipantPhone,
      is_blocked: false,
      raw_provider_data: message.combinedRawData,
    });

  if (insertError) {
    console.error(
      "❌ Failed to save group message from WhatsApp:",
      insertError,
    );
    throw insertError;
  }

  // Do not forward from outgoingMessageStatus to avoid duplicate forwards.
  // Forwarding is handled by outgoingMessageReceived/incomingMessageReceived flow.
  return jsonResponse({ success: true, contactType: "group" });
}
