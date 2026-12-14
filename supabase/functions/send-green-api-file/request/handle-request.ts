// send-green-api-file: a signed-in user sends a file (image, video, document
// or voice) to a phone or group from a Green API line of their tenant; a
// service-role call (claude-send-as) sends a file by URL (service-send.ts).
import { checkWhatsAppSend } from "../../_shared/integration-guard.ts";
import { lineStore } from "../../_shared/report-sender/line-store.ts";
import { sendKindColumns } from "../../_shared/client-card/send-kind.ts";
import { authorizeClientSend } from "../../_shared/client-send/authorize.ts";
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../../_shared/supabase-clients.ts";
import { internalError } from "../../_shared/telephony/response.ts";
import { isServiceKey } from "../../_shared/timing-safe-equal.ts";
import { legacyGreenLine } from "../line/legacy-line.ts";
import { corsHeaders, reply } from "../respond.ts";
import { uploadGreenFile } from "../send/green-upload.ts";
import { prepareGreenFileSend } from "../send/prepare.ts";
import { saveSentFile } from "../send/save-sent-file.ts";
import { bufferedFile, uploadFields } from "./read-upload.ts";
import { resolveSendTenant } from "./resolve-tenant.ts";
import { sendFileForService } from "./service-send.ts";

/** Serves one request; errors become 500, and an upstream timeout 504. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await sendFile(req);
  } catch (error) {
    // Database and upstream text stays in the log, never in the response.
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" ||
        error.name === "AbortError" ||
        error.message.includes("timeout"));
    if (!isTimeout) {
      return internalError("send-green-api-file", error);
    }
    console.error("❌ Timeout in send-green-api-file:", error);
    return reply({ error: "Green API timeout", code: "timeout" }, 504);
  }
}

/** The checks, the upload and the chat row of one file send. */
async function sendFile(req: Request): Promise<Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return reply({ error: "Missing authorization header" }, 401);
  }
  const token = authHeader.replace("Bearer ", "");
  if (isServiceKey(token, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {
    return await sendFileForService(req);
  }
  const client = userClient(authHeader);
  const userId = await signedInUser(client, authHeader);
  if (!userId) {
    return reply({ error: "Unauthorized" }, 401);
  }
  const form = await req.formData();
  const fields = uploadFields(form);
  // Past the service-key branch every send here is a person's, so an
  // unnamed kind is "chat" and the client guard passes it.
  const isServiceRole = false;
  const sendColumns = sendKindColumns({
    sendKind: fields.sendKind,
    sendRef: fields.sendRef,
    isServiceRole,
  });
  const file = await bufferedFile(form);
  if (!file) {
    return reply({ error: "No file provided" }, 400);
  }
  if (file.bytes.byteLength === 0) {
    return reply({ error: "File is empty (0 bytes)" }, 400);
  }
  const { tenantId, groupChatId } = await resolveSendTenant(
    client,
    userId,
    fields,
  );
  if (!tenantId) {
    return reply({ error: "Tenant not found" }, 404);
  }
  // A group the tenant does not own would otherwise fall through to a phone send.
  if (fields.groupId && !groupChatId) {
    return reply({ error: "contact_not_found" }, 400);
  }
  const admin = serviceClient();
  const send = await prepareGreenFileSend(
    {
      store: lineStore(admin),
      legacyLine: (tenant, user) => legacyGreenLine(client, tenant, user),
      guard: checkWhatsAppSend,
      clientSendGuard: (request) => authorizeClientSend(admin, request),
    },
    {
      tenantId,
      userId,
      integrationId: fields.integrationId,
      groupId: fields.groupId,
      groupChatId,
      phoneNumber: fields.phoneNumber,
      clientId: fields.clientId,
      isServiceRole,
      sendKind: fields.sendKind,
      sendRef: fields.sendRef,
    },
  );
  if ("refusal" in send) {
    return reply(send.refusal.body, send.refusal.status);
  }
  const answer = await uploadGreenFile(
    send.line,
    send.chatId,
    file,
    fields.caption,
  );
  const isVoice = fields.fileType === "voice" || file.type.startsWith("audio/");
  await saveSentFile(client, {
    ...send,
    fields,
    tenantId,
    userId,
    isVoice,
    file,
    answer,
    sendColumns,
  });
  return reply({ success: true, messageId: answer.idMessage });
}

/** The signed-in user's id, or null when the token is not accepted. */
async function signedInUser(
  client: DbClient,
  authHeader: string,
): Promise<string | null> {
  const token = authHeader.replace("Bearer ", "");
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}
