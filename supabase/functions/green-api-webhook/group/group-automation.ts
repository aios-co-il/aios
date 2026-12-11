// A group message (incoming, or typed on the phone) starts the tenant's
// WhatsApp automations with the group's name, tags and invite link.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { dispatchAutomation } from "../trigger-automation.ts";
import { groupInviteLink, type GroupRecord } from "./invite-link.ts";

/** Dispatches the group message to trigger-automation; never throws. */
export async function dispatchGroupAutomation(
  call: WebhookCall,
  message: InboundMessage,
  groupId: string,
  participantPhone: string | null,
): Promise<void> {
  const { supabaseClient, tenantId, connectionUserId, isOutgoing } = call;
  try {
    const { data: groupTagsData } = await supabaseClient
      .from("chat_contact_tags")
      .select("tag_id")
      .eq("tenant_id", tenantId)
      .eq("group_id", groupId);
    const groupTags = (groupTagsData ?? []).map((t) => t.tag_id);

    // tenant-scope: groupId is the tenant's own group (ensureGroup).
    const { data: groupRecord } = await supabaseClient
      .from("whatsapp_groups")
      .select("group_name, group_chat_id, invite_link")
      .eq("id", groupId)
      .single();
    const inviteLink = await groupInviteLink(call, groupId, groupRecord);

    await dispatchAutomation(
      message.automationDispatch,
      {
        trigger_type: "whatsapp_message_received",
        tenant_id: tenantId,
        data: {
          sender_name: message.senderData.senderName || null,
          sender_phone: participantPhone,
          message_text: message.messageText,
          group_id: groupId,
          group_name: groupRecord?.group_name || null,
          group_chat_id: groupRecord?.group_chat_id || null,
          contact_type: "group",
          contact_id: groupId,
          contact_name: groupRecord?.group_name || null,
          group_invite_link: inviteLink || null,
          connection_user_id: connectionUserId,
          direction: isOutgoing ? "outbound" : "inbound",
          chat_id: groupChatId(groupRecord),
          tags: groupTags,
        },
      },
      "❌ Error triggering group automation:",
    );
  } catch (automationError) {
    console.error(
      "❌ Error preparing group automation trigger:",
      automationError,
    );
  }
}

/**
 * The automation's chat_id. The inline handler fell back to a `chatId` name
 * that was not in scope, so a group row without group_chat_id threw and the
 * automation was skipped; that is kept until a fix with its own test (AIO-TBD).
 */
function groupChatId(groupRecord: GroupRecord): string {
  if (!groupRecord?.group_chat_id) {
    throw new ReferenceError("chatId is not defined");
  }
  return groupRecord.group_chat_id;
}
