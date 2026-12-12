// send-manus-wa-message: sends one WhatsApp text through a tenant's Manus
// gateway line, after checking the caller, the tenant and the line, then
// logs it in chat history.
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { resolveTarget } from "../contact/resolve-target.ts";
import { chooseManusLine } from "../line/choose-line.ts";
import { corsHeaders, reply } from "../respond.ts";
import { senderAccess } from "../sender-access.ts";
import { addressFor } from "../send/address.ts";
import { sendToGateway } from "../send/gateway-send.ts";
import { stopBeforeSend } from "../send/may-send.ts";
import { saveSentMessage } from "../send/save-sent-message.ts";
import { readCaller } from "./caller.ts";
import { readSendRequest, refuseBody } from "./send-request.ts";

/** Answers one send request. */
export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await send(request);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("send-manus-wa-message error:", msg);
    return reply({ error: msg }, 500);
  }
}

/** Checks, sends and logs; throws on a body that is not JSON or a failed send. */
async function send(request: Request): Promise<Response> {
  const caller = await readCaller(request);
  if (caller instanceof Response) {
    return caller;
  }
  const { isServiceRole } = caller;
  const admin = serviceClient();
  const body = await readSendRequest(request);
  const refused = refuseBody(body, isServiceRole);
  if (refused) {
    return refused;
  }
  const userId = isServiceRole ? (body.senderUserId ?? "") : caller.userId;
  const { tenantId, groupChatId } = await resolveTarget(
    caller.entityClient,
    body,
    userId,
  );

  const access = await senderAccess(admin, tenantId ?? "", userId);
  if (access instanceof Response) {
    return access;
  }
  if (!access.member && !access.superAdmin) {
    return reply({ error: "Forbidden" }, 403);
  }
  if (!tenantId) {
    return reply({ error: "Tenant not found" }, 404);
  }
  if (body.groupId && !groupChatId) {
    return reply({ error: "Group chat id not found" }, 404);
  }

  const manus = await chooseManusLine({
    isServiceRole,
    tenantId,
    userId,
    integrationId: body.integrationId,
    superAdmin: access.superAdmin,
  });
  if (manus instanceof Response) {
    return manus;
  }
  const to = addressFor(groupChatId, body.phoneNumber, manus.line);
  const stopped = await stopBeforeSend({
    tenantId,
    to,
    groupChatId,
    isServiceRole,
    body,
  });
  if (stopped) {
    return stopped;
  }

  const message = body.message ?? "";
  const result = await sendToGateway(manus, to, groupChatId, message);
  if (result.kind === "unknown") {
    return reply(
      {
        success: false,
        delivered: "unknown",
        error:
          "Manus gateway did not respond within timeout; message may or may not have been delivered. Not retried to avoid duplicate sends.",
      },
      202,
    );
  }
  await saveSentMessage({
    body,
    message,
    tenantId,
    userId,
    isServiceRole,
    line: manus.line,
    to,
    groupChatId,
    reply: result.reply,
  });
  return reply({ success: true, messageId: result.reply.messageId });
}
