import {
  insertMessage,
  loadRoute,
  serviceClient,
  setConversationStatus,
} from "../../_shared/agent-channel/store.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";

/** Save Carmen's streamed reply in the conversation and set it idle. */
export async function persistAssistant({
  sb,
  tenantId,
  body,
}: ChannelRequest): Promise<Response> {
  const conversationId = String(body.conversation_id || "");
  const content = String(body.content || "").trim();
  if (!conversationId || !content) {
    return json(400, { error: "conversation_id and content are required" });
  }
  const channel = await persistChannel(sb, tenantId, body.brain_slug);
  const { row, duplicate } = await insertMessage(
    sb,
    {
      tenant_id: tenantId,
      conversation_id: conversationId,
      role: "assistant",
      speaker: "carmen",
      channel,
      content,
      idempotency_key: body.idempotency_key
        ? String(body.idempotency_key)
        : null,
      metadata: {
        origin: "internal",
        input_mode: body.input_mode || "typed",
        delivery_mode: "text",
      },
    },
    { answerMayBeSaved: true },
  );
  await setConversationStatus(sb, conversationId, "idle");
  return json(200, { ok: true, duplicate, message_id: row.id });
}

/**
 * Carmen's streamed reply belongs to her own thread, except when a model
 * brain or "נתב חכם" ran her loop: then it stays on that brain's thread.
 */
async function persistChannel(
  sb: ReturnType<typeof serviceClient>,
  tenantId: string,
  brainSlug: unknown,
): Promise<string> {
  if (typeof brainSlug !== "string" || !brainSlug) {
    return "internal";
  }
  const route = await loadRoute(sb, tenantId, { slug: brainSlug });
  return route && route.slug === brainSlug && route.route_type === "model"
    ? route.slug
    : "internal";
}
