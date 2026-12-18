// A group message: the group row is found or created, the message stored,
// mirrored to linked team channels, tagged unread and dispatched.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { jsonResponse } from "../respond.ts";
import { forwardStoredSend } from "../stored-send-forward.ts";
import { forwardToTeamChannels } from "../team-forward.ts";
import { tagUnread } from "../unread-tag.ts";
import { ensureGroup } from "./ensure-group.ts";
import { dispatchGroupAutomation } from "./group-automation.ts";
import { observeGroupMember } from "./observe-member.ts";
import { storeGroupMessage } from "./store-group-message.ts";

/** Handles one group message. */
export async function handleGroupMessage(
  call: WebhookCall,
  message: InboundMessage,
): Promise<Response> {
  const { senderData } = message;
  const { isIncoming, isOutgoing, isManualOutgoing } = call;
  const groupChatId = senderData.chatId;

  console.log(
    "chatName from API (unreliable):",
    senderData.chatName,
    "Direction:",
    isOutgoing ? "outgoing" : "incoming",
  );

  const { groupId, groupIsBlocked } = await ensureGroup(call, groupChatId);
  const blockedContact = await isGroupBlocked(call, groupId);
  if (blockedContact || groupIsBlocked) {
    return jsonResponse({
      success: true,
      blocked: true,
      message: "Group is blocked",
    });
  }

  if (isIncoming) {
    await unhideGroup(call, groupId);
  }

  const { participantPhone, groupEchoMerged } = await storeGroupMessage(
    call,
    message,
    groupId,
  );
  await message.messageClaim.complete();

  if (isIncoming && participantPhone) {
    await observeGroupMember(
      call,
      { groupId, groupChatId },
      participantPhone,
      senderData.senderName || null,
    );
  }

  await mirrorGroupMessage(call, message, groupId, groupEchoMerged);
  if (isIncoming) {
    await tagUnread(call, { group_id: groupId });
  }
  if (isIncoming || isManualOutgoing) {
    await dispatchGroupAutomation(call, message, groupId, participantPhone);
  }

  return jsonResponse({ success: true, contactType: "group", groupId });
}

/** True when the connection's blocked_contacts names the group. */
async function isGroupBlocked(
  call: WebhookCall,
  groupId: string,
): Promise<boolean> {
  if (!call.connectionUserId) {
    return false;
  }
  const { data: blockedContact } = await call.supabaseClient
    .from("blocked_contacts")
    .select("id")
    .eq("tenant_id", call.tenantId)
    .eq("connection_user_id", call.connectionUserId)
    .eq("group_id", groupId)
    .maybeSingle();
  return Boolean(blockedContact);
}

/** An incoming message brings a hidden group back to the chat list. */
async function unhideGroup(call: WebhookCall, groupId: string): Promise<void> {
  await call.supabaseClient
    .from("hidden_chats")
    .delete()
    .eq("tenant_id", call.tenantId)
    .eq("group_id", groupId);
}

/**
 * Mirrors the message to the group's team channels: phone-sent messages under
 * the connection's name. A merged API echo hands over its stored send's mirror.
 */
async function mirrorGroupMessage(
  call: WebhookCall,
  message: InboundMessage,
  groupId: string,
  groupEchoMerged: boolean,
): Promise<void> {
  if (groupEchoMerged) {
    await forwardStoredSend(message.storedSendForward);
    return;
  }
  await forwardToTeamChannels(
    call.supabaseClient,
    call.tenantId,
    call.connectionUserId,
    message.senderData.chatId,
    call.isOutgoing
      ? call.connectionDisplayName
      : message.senderData.senderName,
    message.messageText,
    message.messageData,
    groupId,
  );
}
