// send-green-api-message: the chat history row of a sent message.
import { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { SendRequest } from "../request/send-request.ts";
import type { GreenResult } from "./green-send.ts";

export type SentMessage = {
  body: SendRequest;
  tenantId: string;
  userId: string;
  isServiceRole: boolean;
  line: SenderLine;
  chatId: string;
  groupChatId: string | undefined;
  result: GreenResult;
};

/** Logs the send in chat_messages; a failed insert is only logged. */
export async function saveSentMessage(
  admin: DbClient,
  sent: SentMessage,
): Promise<void> {
  const { body } = sent;
  const { error } = await admin.from("chat_messages").insert({
    client_id: body.clientId || null,
    lead_id: body.leadId || null,
    group_id: body.groupId || null,
    tenant_id: sent.tenantId,
    connection_user_id: sent.line.user_id || sent.userId,
    integration_id: sent.line.id,
    message_text: body.message as string,
    direction: "outbound",
    channel: "whatsapp",
    provider: "green_api",
    sent_by_user_id: sent.userId,
    raw_provider_data: sent.result as Json,
    // A group row has no phone; a private one keeps the digits of its chat.
    sender_phone: sent.groupChatId ? null : sent.chatId.replace("@c.us", ""),
    ...sendKindColumns({
      sendKind: body.sendKind,
      sendRef: body.sendRef,
      isServiceRole: sent.isServiceRole,
    }),
  });
  if (error) {
    console.error("Failed to save message:", error);
  }
}
