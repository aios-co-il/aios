// A group message (incoming, or typed on the phone) starts the tenant's
// WhatsApp automations with the group's name, tags and invite link.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { dispatchAutomation } from "../trigger-automation.ts";
import { groupInviteLink } from "./invite-link.ts";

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
          chat_id: groupRecord?.group_chat_id || message.senderData.chatId,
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
