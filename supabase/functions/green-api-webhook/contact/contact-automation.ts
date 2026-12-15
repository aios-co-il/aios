// A private-chat message Carmen did not handle starts the tenant's WhatsApp
// automations with the contact's name and tags.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { dispatchAutomation } from "../trigger-automation.ts";
import type { ChatContact } from "./find-contact.ts";

/** Dispatches the message to trigger-automation; never throws. */
export async function dispatchContactAutomation(
  call: WebhookCall,
  message: InboundMessage,
  contact: ChatContact,
): Promise<void> {
  const { tenantId, connectionUserId, isOutgoing } = call;
  const { clientId, leadId } = contact;
  const { senderData, phoneNumber, sourcePhoneNumber } = message;
  try {
    const contactTags = await chatTags(call, message, contact);
    const contactName = await chatContactName(call, message, contact);

    await dispatchAutomation(
      message.automationDispatch,
      {
        trigger_type: "whatsapp_message_received",
        tenant_id: tenantId,
        data: {
          chat_id: senderData.chatId,
          sender_name: senderData.senderName || null,
          sender_phone: phoneNumber,
          source_phone: sourcePhoneNumber,
          source_phone_number: sourcePhoneNumber,
          message_text: message.messageText,
          direction: isOutgoing ? "outgoing" : "incoming",
          group_id: null,
          group_name: null,
          group_chat_id: null,
          contact_type: clientId ? "client" : leadId ? "lead" : "unknown",
          contact_id: clientId || leadId || null,
          contact_name: contactName || null,
          connection_user_id: connectionUserId,
          tags: contactTags,
        },
      },
      "❌ Error triggering automation:",
    );
  } catch (automationError) {
    console.error("❌ Error preparing automation trigger:", automationError);
  }
}

/** The chat's tag ids: by contact, else by phone. */
async function chatTags(
  call: WebhookCall,
  message: InboundMessage,
  { clientId, leadId }: ChatContact,
): Promise<Array<string>> {
  const tagQuery = call.supabaseClient
    .from("chat_contact_tags")
    .select("tag_id")
    .eq("tenant_id", call.tenantId);

  if (clientId) {
    tagQuery.eq("client_id", clientId);
  } else if (leadId) {
    tagQuery.eq("lead_id", leadId);
  } else {
    tagQuery.eq("sender_phone", message.phoneNumber);
  }

  const { data: contactTagsData } = await tagQuery;
  return (contactTagsData ?? []).map((t) => t.tag_id);
}

/** The client's or lead's name, else the WhatsApp name or the phone. */
async function chatContactName(
  call: WebhookCall,
  message: InboundMessage,
  { clientId, leadId }: ChatContact,
): Promise<string | null | undefined> {
  const { supabaseClient } = call;
  if (clientId) {
    // tenant-scope: clientId came from the tenant-filtered phone match.
    const { data } = await supabaseClient
      .from("clients")
      .select("name")
      .eq("id", clientId)
      .single();
    return data?.name;
  }
  if (leadId) {
    // tenant-scope: leadId came from the tenant-filtered phone match.
    const { data } = await supabaseClient
      .from("leads")
      .select("contact_name")
      .eq("id", leadId)
      .single();
    return data?.contact_name;
  }
  return message.senderData.senderName || message.phoneNumber;
}
