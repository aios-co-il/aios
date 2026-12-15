// send-green-api-message: sends one WhatsApp text through a tenant's Green
// API line, after checking the caller, the tenant, the contact and the line,
// then logs it in chat history.
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { contactMatchesTenant } from "../contact/contact-tenant.ts";
import { resolveTarget } from "../contact/resolve-tenant.ts";
import { chooseGreenLine } from "../line/choose-line.ts";
import { corsHeaders, reply } from "../respond.ts";
import { chatIdFor } from "../send/chat-id.ts";
import { sendGreenMessage } from "../send/green-send.ts";
import { stopBeforeSend } from "../send/may-send.ts";
import { saveSentMessage } from "../send/save-sent-message.ts";
import { readCaller } from "./caller.ts";
import { tenantMembership } from "./membership.ts";
import { readSendRequest, refuseBody } from "./send-request.ts";

/** Answers one send request. */
export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await send(request);
  } catch (error) {
    console.error("Error in send-green-api-message:", error);
    return reply(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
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
  const userId = isServiceRole ? String(body.senderUserId) : caller.userId;
  const { tenantId, groupChatId } = await resolveTarget(
    caller.entityClient,
    body,
    userId,
  );
  const membership = await tenantMembership(admin, tenantId, userId);
  if (!membership.allowed) {
    return reply({ error: "Forbidden" }, 403);
  }
  if (!tenantId) {
    console.error("❌ Could not determine tenant for user:", userId);
    return reply({ error: "Tenant not found" }, 404);
  }
  // A group the tenant does not own would otherwise fall through to a phone send.
  if (
    (body.groupId && !groupChatId) ||
    !(await contactMatchesTenant(admin, tenantId, body.clientId, body.leadId))
  ) {
    console.warn("[send-green-api] refused mismatched contact tenant");
    return reply({ error: "contact_not_found" }, 400);
  }
  const green = await chooseGreenLine({
    isServiceRole,
    tenantId,
    userId,
    integrationId: body.integrationId,
    superAdmin: membership.superAdmin,
  });
  if (green instanceof Response) {
    return green;
  }
  const chatId = chatIdFor(groupChatId, body.phoneNumber, green.line);
  const stopped = await stopBeforeSend(admin, {
    tenantId,
    chatId,
    groupChatId,
    isServiceRole,
    body,
  });
  if (stopped) {
    return stopped;
  }
  const result = await sendGreenMessage(
    green,
    chatId,
    body.message,
    body.quotedMessageId,
  );
  await saveSentMessage(admin, {
    body,
    tenantId,
    userId,
    isServiceRole,
    line: green.line,
    chatId,
    groupChatId,
    result,
  });
  return reply({ success: true, messageId: result.idMessage });
}
