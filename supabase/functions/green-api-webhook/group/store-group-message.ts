// A group message is stored on the group, under the participant who sent it,
// after the group's avatar is fetched once.
import { resolveGroupParticipantPhone } from "../../_shared/carmen-group-sender.ts";
import { fetchWhatsAppAvatar } from "../green-api/api.ts";
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

/** Stores the message; returns the participant and whether the send stored it. */
export async function storeGroupMessage(
  call: WebhookCall,
  message: InboundMessage,
  groupId: string,
): Promise<{ participantPhone: string | null; groupEchoMerged: boolean }> {
  const { supabaseClient, webhookData, tenantId, connectionUserId } = call;
  const { senderData, phoneNumber, sourcePhoneNumber } = message;
  const { isOutgoing } = call;
  const groupChatId = senderData.chatId;

  await fetchGroupAvatar(call, groupId, groupChatId);

  // sender_phone MUST be the participant, not the group JID.
  const participantPhone = resolveGroupParticipantPhone({
    groupChatId,
    phoneNumber,
    sourcePhoneNumber,
    senderWid: call.senderWid,
    selfWid: call.selfWid,
    isOutgoing,
  });
  const { data: savedGroupRows, error: insertError } = await supabaseClient
    .from("chat_messages")
    .insert({
      group_id: groupId,
      tenant_id: tenantId,
      connection_user_id: connectionUserId,
      message_text: message.messageText,
      direction: isOutgoing ? "outbound" : "inbound",
      channel: "whatsapp",
      provider: "green_api",
      sender_phone: participantPhone,
      sender_name: senderData.senderName || null,
      is_blocked: false,
      raw_provider_data: webhookData,
    })
    .select("id");

  if (insertError) {
    console.error("❌ Failed to save group message:", insertError);
    throw insertError;
  }
  console.log("[green-api group] chat_messages saved", {
    groupChatId,
    participantPhone,
    direction: isOutgoing ? "outbound" : "inbound",
  });

  // merge_green_api_send_echo dropped this echo: the send stored the
  // message after the duplicate check.
  const groupEchoMerged =
    message.isApiEcho &&
    Array.isArray(savedGroupRows) &&
    savedGroupRows.length === 0;
  return { participantPhone, groupEchoMerged };
}

/** Stores the group's WhatsApp avatar when it has none yet. */
async function fetchGroupAvatar(
  call: WebhookCall,
  groupId: string,
  groupChatId: string,
): Promise<void> {
  const { supabaseClient, apiToken, instanceId } = call;
  // tenant-scope: groupId is the tenant's own group (ensureGroup).
  const { data: groupData } = await supabaseClient
    .from("whatsapp_groups")
    .select("whatsapp_avatar_url")
    .eq("id", groupId)
    .single();

  if (groupData?.whatsapp_avatar_url || !apiToken) {
    return;
  }
  const groupAvatarUrl = await fetchWhatsAppAvatar(
    instanceId,
    apiToken,
    groupChatId,
  );
  if (groupAvatarUrl) {
    await supabaseClient
      .from("whatsapp_groups")
      .update({ whatsapp_avatar_url: groupAvatarUrl })
      .eq("id", groupId);
  }
}
