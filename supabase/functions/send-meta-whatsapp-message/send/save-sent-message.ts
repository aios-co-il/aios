// send-meta-whatsapp-message: the chat history row of a sent message.
import { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { SendRequest } from "../request/send-request.ts";
import type { MetaLine } from "../line/find-line.ts";
import type { GraphResult } from "./post-message.ts";

export type SentMessage = {
  body: SendRequest;
  tenantId: string;
  to: string;
  userId: string;
  isServiceRole: boolean;
  line: MetaLine;
  phoneNumberId: string;
  result: GraphResult | null;
  messageId: string | null;
  templateText: string | null;
};

/** Logs the send in chat_messages; a failed insert is only logged. */
export async function saveSentMessage(
  admin: DbClient,
  sent: SentMessage,
): Promise<void> {
  const { body, line } = sent;
  const template = body.template;
  // The body's text as given: a caller that sends a non-string keeps it.
  const text =
    body.message || sent.templateText || `[תבנית: ${template?.name}]`;
  const { error } = await admin.from("chat_messages").insert({
    client_id: body.clientId ?? null,
    lead_id: body.leadId ?? null,
    tenant_id: sent.tenantId,
    connection_user_id: line.user_id ?? sent.userId,
    integration_id: line.id,
    message_text: text as string,
    direction: "outbound",
    channel: "whatsapp",
    provider: "meta_whatsapp",
    sender_phone: sent.to,
    sent_by_user_id: sent.userId,
    raw_provider_data: {
      ...sent.result,
      idMessage: sent.messageId,
      phone_number_id: sent.phoneNumberId,
      template: template ?? null,
    } as Json,
    ...sendKindColumns({
      sendKind: body.sendKind,
      sendRef: body.sendRef,
      isServiceRole: sent.isServiceRole,
    }),
  });
  if (error) {
    console.error("Failed to save Meta WhatsApp message", error);
  }
}
