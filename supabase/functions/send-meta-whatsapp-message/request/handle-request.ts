// send-meta-whatsapp-message: sends one WhatsApp text or template through a
// tenant's Meta Cloud API (or Kapso) line, after checking the caller, the
// recipient and the line, then logs it in chat history.
import { cloudApiTransport } from "../../_shared/kapso/cloud-api.ts";
import { resolveContact } from "../contact/resolve-contact.ts";
import { findMetaLine } from "../line/find-line.ts";
import { lineAccessDenied } from "../line/line-access.ts";
import { corsHeaders, reply } from "../respond.ts";
import { graphBody } from "../send/graph-body.ts";
import { postMessage } from "../send/post-message.ts";
import { saveSentMessage } from "../send/save-sent-message.ts";
import { sentTemplateText } from "../send/template-text.ts";
import { readCaller } from "./caller.ts";
import { checkMaySend } from "./may-send.ts";
import { readSendRequest, refuseBody } from "./send-request.ts";

/** Answers one send request. */
export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }
  try {
    return await send(request);
  } catch (error) {
    console.error("send-meta-whatsapp-message error", error);
    return reply(
      { error: error instanceof Error ? error.message : "unknown_error" },
      500,
    );
  }
}

/** Checks, sends and logs; throws on a failed lookup. */
async function send(request: Request): Promise<Response> {
  const caller = await readCaller(request);
  if (caller instanceof Response) {
    return caller;
  }
  const { admin, isServiceRole } = caller;
  const body = await readSendRequest(request);
  const refused = refuseBody(body, isServiceRole);
  if (refused) {
    return refused;
  }
  const userId = isServiceRole ? String(body.senderUserId) : caller.userId;
  const contact = await resolveContact(caller.entityClient, body);
  if (contact instanceof Response) {
    return contact;
  }
  const { tenantId, to } = contact;
  const allowed = await checkMaySend(admin, {
    tenantId,
    to,
    userId,
    isServiceRole,
    body,
  });
  if (allowed instanceof Response) {
    return allowed;
  }
  const line = await findMetaLine(admin, tenantId, body.integrationId);
  if (!line) {
    return reply({ error: "meta_whatsapp_not_connected" }, 400);
  }
  const denied = await lineAccessDenied(admin, line, {
    tenantId,
    userId,
    superAdmin: allowed.superAdmin,
  });
  if (denied) {
    return denied;
  }
  const settings = (line.settings ?? {}) as Record<string, unknown>;
  const route = await cloudApiTransport(admin, line, settings);
  if (!route.ok) {
    return reply({ error: route.error }, 400);
  }
  const phoneNumberId = String(
    settings.phone_number_id ?? line.instance_id ?? "",
  );
  if (!phoneNumberId) {
    return reply({ error: "phone_number_id_missing" }, 400);
  }
  const payload = graphBody(to, body.message, body.template);
  const result = await postMessage(route.transport, phoneNumberId, payload);
  if (result instanceof Response) {
    return result;
  }
  const messageId = result?.messages?.[0]?.id ?? null;
  const templateText = await sentTemplateText(
    body.template,
    settings.waba_id,
    route.transport,
  );
  await saveSentMessage(admin, {
    body,
    tenantId,
    to,
    userId,
    isServiceRole,
    line,
    phoneNumberId,
    result,
    messageId,
    templateText,
  });
  return reply({ success: true, messageId });
}
