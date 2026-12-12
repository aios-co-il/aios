// send-manus-wa-message: the chat history row of a sent message.
import { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { SendRequest } from "../request/send-request.ts";
import type { GatewayReply } from "./gateway-send.ts";

/** Stores the outbound message; a failed insert is logged, not returned. */
export async function saveSentMessage(input: {
  body: SendRequest;
  message: string;
  tenantId: string;
  userId: string;
  isServiceRole: boolean;
  line: SenderLine;
  to: string;
  groupChatId: string | undefined;
  reply: GatewayReply;
}): Promise<void> {
  const { body, tenantId, userId, isServiceRole, line, to, groupChatId } =
    input;
  const { error } = await serviceClient()
    .from("chat_messages")
    .insert({
      client_id: body.clientId || null,
      lead_id: body.leadId || null,
      group_id: body.groupId || null,
      tenant_id: tenantId,
      connection_user_id: line.user_id || userId,
      integration_id: line.id,
      message_text: input.message,
      direction: "outbound",
      channel: "whatsapp",
      provider: "manus_wa",
      sent_by_user_id: userId,
      raw_provider_data: input.reply,
      sender_phone: groupChatId ? null : to,
      ...sendKindColumns({
        sendKind: body.sendKind,
        sendRef: body.sendRef,
        isServiceRole,
      }),
    });
  if (error) {
    console.error("Failed to save message:", error);
  }
}
