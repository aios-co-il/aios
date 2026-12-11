// The chat row of a sent file. Bounded: the file already went, so a slow or
// failed insert is logged and never fails the send.
import {
  CHAT_MESSAGES_INSERT_TIMEOUT_MS,
  withTimeout,
} from "../../_shared/send-green-api-file-chat-resolve.mjs";
import type { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import type { UploadFields } from "../request/read-upload.ts";
import type { GreenAnswer } from "./green-upload.ts";

export type SentFile = {
  fields: UploadFields;
  tenantId: string;
  userId: string;
  line: SenderLine;
  chatId: string;
  usedGroupChat: boolean;
  isVoice: boolean;
  file: { name: string; type: string };
  answer: GreenAnswer;
  sendColumns: ReturnType<typeof sendKindColumns>;
};

/** How the chat shows the file: voice, image, video or document. */
export function sentFileText(
  isVoice: boolean,
  file: { name: string; type: string },
  caption: string,
): string {
  if (isVoice) {
    return `[הודעה קולית]${caption ? ": " + caption : ""}`;
  }
  if (file.type.startsWith("image/")) {
    return caption || "[תמונה]";
  }
  if (file.type.startsWith("video/")) {
    return caption || "[וידאו]";
  }
  return `[מסמך: ${file.name}]${caption ? " - " + caption : ""}`;
}

/** Inserts the outbound chat row, logging instead of failing. */
export async function saveSentFile(
  client: DbClient,
  sent: SentFile,
): Promise<void> {
  const { fields } = sent;
  try {
    await withTimeout(
      client.from("chat_messages").insert({
        client_id: fields.clientId || null,
        lead_id: fields.leadId || null,
        group_id: fields.groupId || null,
        tenant_id: sent.tenantId,
        connection_user_id: sent.userId,
        integration_id: sent.line.id,
        message_text: sentFileText(sent.isVoice, sent.file, fields.caption),
        direction: "outbound",
        channel: "whatsapp",
        provider: "green_api",
        sent_by_user_id: sent.userId,
        raw_provider_data: sent.answer,
        sender_phone: !sent.usedGroupChat
          ? sent.chatId.replace("@c.us", "")
          : null,
        ...sent.sendColumns,
      }),
      CHAT_MESSAGES_INSERT_TIMEOUT_MS,
      "chat_messages_insert",
    );
  } catch (insertErr) {
    console.warn(
      `[send-green-api-file] chat_messages insert skipped after ${sent.isVoice ? "voice" : "file"} send`,
      insertErr,
    );
  }
}
