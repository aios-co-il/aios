// A private-chat message: stored on its client or lead, mirrored to linked
// team channels, tagged unread, offered to Carmen, and dispatched to
// automations when Carmen did not handle it.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { jsonResponse } from "../respond.ts";
import { forwardStoredSend } from "../stored-send-forward.ts";
import { forwardToTeamChannels } from "../team-forward.ts";
import { tagUnread, type TagTarget } from "../unread-tag.ts";
import { runCarmenTurn } from "./carmen-turn.ts";
import { dispatchContactAutomation } from "./contact-automation.ts";
import { findChatContact, type ChatContact } from "./find-contact.ts";
import { storeContactMessage } from "./store-contact-message.ts";

/** Handles one private-chat message. */
export async function handleContactMessage(
  call: WebhookCall,
  message: InboundMessage,
): Promise<Response> {
  const contact = await findChatContact(call, message);
  if ("blocked" in contact) {
    return jsonResponse({
      success: true,
      blocked: true,
      message: contact.blocked,
    });
  }

  const { echoMerged } = await storeContactMessage(call, message, contact);
  await message.messageClaim.complete();

  // A merged API echo hands over its stored send's team mirror instead.
  if (echoMerged) {
    await forwardStoredSend(message.storedSendForward);
  } else {
    await forwardToTeamChannels(
      call.supabaseClient,
      call.tenantId,
      call.connectionUserId,
      message.senderData.chatId,
      message.senderData.senderName,
      message.messageText,
      message.messageData,
    );
  }

  if (!call.isOutgoing) {
    await tagUnread(call, unreadTarget(message, contact));
  }

  const carmenOutcome = await runCarmenTurn(call, message);
  if (!carmenOutcome && (call.isIncoming || call.isManualOutgoing)) {
    await dispatchContactAutomation(call, message, contact);
  }

  const { clientId, leadId } = contact;
  return jsonResponse({
    success: true,
    contactType: clientId ? "client" : leadId ? "lead" : "unknown",
    contactId: clientId || leadId || null,
    tenantId: call.tenantId,
    carmen: carmenOutcome,
  });
}

/** The unread tag goes on the client, else the lead, else the phone. */
function unreadTarget(
  message: InboundMessage,
  { clientId, leadId }: ChatContact,
): TagTarget {
  if (clientId) {
    return { client_id: clientId };
  }
  if (leadId) {
    return { lead_id: leadId };
  }
  return { sender_phone: message.phoneNumber };
}
