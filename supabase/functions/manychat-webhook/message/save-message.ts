// The chat row of a ManyChat event, inbound or outbound.
import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FoundClient } from "../contact/find-client.ts";

/** The events ManyChat sends for a message that left the business. */
const OUTBOUND_EVENTS = [
  "message_sent",
  "agent_reply",
  "bot_reply",
  "template_sent",
  "automation_sent",
];

/** The fields of the payload this function reads. */
export type ManyChatPayload = {
  subscriber?: { id?: string };
  message?: { text?: string; type?: string };
  channel?: string;
  event_type?: string;
  type?: string;
  phone?: string;
};

/** Whether the event is a message the business sent. */
export function isOutboundEvent(payload: ManyChatPayload): boolean {
  const eventType = payload.event_type || payload.type || "message_received";
  return OUTBOUND_EVENTS.includes(eventType);
}

/** The message text, or a note of its type when it has none. */
function messageText(message: ManyChatPayload["message"]): string {
  if (message && message.text) {
    return message.text;
  }
  if (message && message.type) {
    return `[${message.type} message received]`;
  }
  return "";
}

/** Inserts the chat row; returns the insert error, if any. */
export async function saveManyChatMessage(
  admin: DbClient,
  client: FoundClient,
  payload: ManyChatPayload,
) {
  const { error } = await admin.from("chat_messages").insert({
    client_id: client.id,
    // A client row without a tenant fails the insert, as before.
    tenant_id: client.tenant_id as string,
    direction: isOutboundEvent(payload) ? "outbound" : "inbound",
    message_text: messageText(payload.message),
    channel: payload.channel || "whatsapp",
    provider: "manychat",
    connection_user_id: client.id,
    raw_provider_data: payload as Json,
  });
  return error;
}
