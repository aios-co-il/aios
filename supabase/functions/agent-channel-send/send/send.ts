import { ensureConversation } from "../../_shared/agent-channel/store.ts";
import { parseAttachments } from "../attachments.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";
import { chooseRoute, selectRoute } from "./route.ts";
import { earlierSend, storeUserMessage } from "./user-message.ts";
import { checkLoopGuard, dispatchToBrain } from "./dispatch.ts";

/** Send (or select_route): store the user's message and dispatch it to the chosen brain. */
export async function sendToBrain(req: ChannelRequest): Promise<Response> {
  const { sb, tenantId, userId, agentId, action, body } = req;
  const content = String(body.content || body.command_text || "").trim();
  const attachments = parseAttachments(body.attachments);
  if (action === "send" && !content && attachments.length === 0) {
    return json(400, { error: "content or attachments are required" });
  }

  const choice = await chooseRoute(req);
  if ("response" in choice) {
    return choice.response;
  }
  const { route, level } = choice;
  if (action === "select_route") {
    return await selectRoute(req, route);
  }

  const conv = await ensureConversation(sb, {
    conversationId: body.conversation_id ? String(body.conversation_id) : null,
    tenantId,
    userId,
    agentId,
    route,
    title: content,
  });

  const idempotencyKey = String(body.idempotency_key || crypto.randomUUID());
  const reused = await earlierSend(req, idempotencyKey);
  if (reused) {
    return json(200, { ...reused, duplicate: true });
  }

  if (conv.status === "debating" && route.route_type !== "parliament") {
    return json(409, {
      error: "conversation is locked while parliament is running",
    });
  }

  const stored = await storeUserMessage(req, {
    conversationId: conv.id,
    route,
    content,
    attachments,
    idempotencyKey,
  });
  if ("reused" in stored) {
    return json(200, { ...stored.reused, duplicate: true });
  }

  await checkLoopGuard(req, conv.id, route);
  return await dispatchToBrain(req, {
    conversationId: conv.id,
    route,
    level,
    content,
    attachments,
    idempotencyKey,
    userMessage: stored.row,
  });
}
