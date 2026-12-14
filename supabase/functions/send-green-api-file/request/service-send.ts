// send-green-api-file for another edge function (claude-send-as): a JSON body
// with the file's https URL, sent for the senderUserId it names through
// Green API's sendFileByUrl. The same tenant, line, client-send and Staging
// checks as a user's upload run first (send/prepare.ts).
import { checkWhatsAppSend } from "../../_shared/integration-guard.ts";
import { lineStore } from "../../_shared/report-sender/line-store.ts";
import { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import { authorizeClientSend } from "../../_shared/client-send/authorize.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { GreenAnswer } from "../send/green-upload.ts";
import { isTimeout, sendGreenFileByUrl } from "../send/green-url-send.ts";
import { prepareGreenFileSend } from "../send/prepare.ts";
import { saveSentFile } from "../send/save-sent-file.ts";
import { readUrlSend } from "./url-send-body.ts";

/** Checks and sends one service-role file send. */
export async function sendFileForService(req: Request): Promise<Response> {
  const body = await readUrlSend(req);
  if ("error" in body) {
    console.warn("[send-green-api-file] refused service body:", body.error);
    return reply({ error: body.error }, 400);
  }
  const admin = serviceClient();
  const groupChatId = await tenantGroupChatId(
    admin,
    body.fields.tenantId,
    body.fields.groupId,
  );
  if (body.fields.groupId && !groupChatId) {
    return reply({ error: "contact_not_found" }, 400);
  }
  const send = await prepareGreenFileSend(
    {
      store: lineStore(admin),
      // A service call names its line; it never falls back to another.
      legacyLine: () => Promise.resolve(null),
      guard: checkWhatsAppSend,
      clientSendGuard: (request) => authorizeClientSend(admin, request),
    },
    {
      tenantId: body.fields.tenantId,
      userId: body.senderUserId,
      integrationId: body.fields.integrationId,
      groupId: body.fields.groupId,
      groupChatId,
      phoneNumber: body.fields.phoneNumber,
      clientId: body.fields.clientId,
      isServiceRole: true,
      sendKind: body.fields.sendKind,
      sendRef: body.fields.sendRef,
    },
  );
  if ("refusal" in send) {
    return reply(send.refusal.body, send.refusal.status);
  }
  let answer: GreenAnswer;
  try {
    answer = await sendGreenFileByUrl(
      send.line,
      send.chatId,
      body.file,
      body.fields.caption,
    );
  } catch (error) {
    if (!isTimeout(error)) {
      throw error;
    }
    // Green API may have sent it: 202 tells claude-send-as never to repeat it.
    console.error("[send-green-api-file] service send timed out:", error);
    return reply(
      {
        success: false,
        delivered: "unknown",
        error: "Green API did not confirm the send",
      },
      202,
    );
  }
  await saveSentFile(admin, {
    ...send,
    fields: body.fields,
    tenantId: body.fields.tenantId,
    userId: body.senderUserId,
    isVoice: false,
    file: { name: body.file.name, type: body.file.type },
    answer,
    sendColumns: sendKindColumns({
      sendKind: body.fields.sendKind,
      sendRef: body.fields.sendRef,
      isServiceRole: true,
    }),
  });
  return reply({ success: true, messageId: answer.idMessage });
}

/** The group's chat id when the group belongs to the tenant, else undefined. */
async function tenantGroupChatId(
  admin: ReturnType<typeof serviceClient>,
  tenantId: string,
  groupId: string | null,
): Promise<string | undefined> {
  if (!groupId) {
    return undefined;
  }
  const { data, error } = await admin
    .from("whatsapp_groups")
    .select("group_chat_id")
    .eq("id", groupId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.group_chat_id || undefined;
}
