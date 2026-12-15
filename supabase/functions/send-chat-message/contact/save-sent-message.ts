// The sent text in the contact's chat history. A WhatsApp text counts on the
// client card as a daily chat (send_kind "chat", AIO-242). A failed save is
// logged and never fails the send.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json, TablesInsert } from "../../_shared/database.types.ts";
import type { SendRequest } from "../request/send-request.ts";

/** Stores the outbound message for the contact the request names. */
export async function saveSentMessage(
  db: DbClient,
  request: SendRequest,
  tenantId: string,
  userId: string,
  providerData: unknown,
): Promise<void> {
  const row: TablesInsert<"chat_messages"> = {
    tenant_id: tenantId,
    direction: "outbound",
    // The body's own values, as sent (the frontend sends strings).
    message_text: request.message as string,
    channel: request.channel as string,
    provider: "manychat",
    sent_by_user_id: userId,
    connection_user_id: userId,
    raw_provider_data: providerData as Json,
    ...(request.channel === "whatsapp" ? { send_kind: "chat" } : {}),
  };
  if (request.clientId) {
    row.client_id = request.clientId as string;
  } else if (request.leadId) {
    row.lead_id = request.leadId as string;
  }
  const { error } = await db.from("chat_messages").insert(row);
  if (error) {
    console.error("Save message error:", error);
  }
}
