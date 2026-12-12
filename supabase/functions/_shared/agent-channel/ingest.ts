import type { CallbackPayload } from "./types.ts";
import { speakerForOrigin, resolveCallbackOrigin } from "./logic.ts";
import {
  insertMessage,
  loadSession,
  logChannelAction,
  serviceClient,
} from "./store.ts";
import { persistMeetingSummaryReply } from "../meeting-summary-cursor.ts";
import { conversationTenant, resolveSession } from "./ingest/session.ts";
import { relayReplyToWhatsApp } from "./ingest/whatsapp-reply.ts";
import { finishAnsweredTurn } from "./ingest/finish.ts";

/** Store an agent's callback in its conversation, then relay, close and log it. */
export async function ingestChannelReply(
  payload: CallbackPayload,
): Promise<{ duplicate: boolean; message_id: string }> {
  const content = String(payload.content || "").trim();
  if (!content) {
    throw new Error("content is required");
  }
  if (!payload.conversation_id) {
    throw new Error("conversation_id is required");
  }

  const sb = serviceClient();
  const hinted = payload.session_id
    ? await loadSession(sb, payload.session_id)
    : null;
  const origin = resolveCallbackOrigin(payload.origin, hinted?.provider);
  const session = hinted || (await resolveSession(sb, payload, origin));
  const tenantId =
    payload.tenant_id ||
    session?.tenant_id ||
    (await conversationTenant(sb, payload.conversation_id));
  if (!tenantId) {
    throw new Error(
      `conversation ${payload.conversation_id} not found in this AIOS environment`,
    );
  }
  if (session && session.conversation_id !== payload.conversation_id) {
    throw new Error("session does not belong to this conversation");
  }
  if (session && session.tenant_id !== tenantId) {
    throw new Error("session tenant mismatch");
  }

  const eventType = payload.event_type || "message";
  const { row, duplicate } = await insertMessage(sb, {
    tenant_id: tenantId,
    conversation_id: payload.conversation_id,
    role: eventType === "message" ? "assistant" : "system",
    speaker: payload.speaker || speakerForOrigin(origin),
    channel: origin,
    content,
    event_type: eventType,
    external_message_id: payload.external_message_id ?? null,
    correlation_id: session?.id ?? null,
    idempotency_key:
      payload.idempotency_key ?? payload.external_message_id ?? null,
    metadata: {
      origin,
      parliament_round:
        payload.parliament_round ?? session?.parliament_round ?? null,
      ...(payload.metadata || {}),
    },
  });

  if (!duplicate && eventType === "message" && session) {
    try {
      await persistMeetingSummaryReply(sb, session.metadata, content);
    } catch (e) {
      console.warn(
        "[agent-channel] meeting summary save:",
        (e as Error)?.message ?? e,
      );
    }
  }

  if (!duplicate && eventType === "message" && session) {
    await relayReplyToWhatsApp(sb, session, {
      tenantId,
      conversationId: payload.conversation_id,
      origin,
      content,
    });
  }

  if (duplicate) {
    return { duplicate: true, message_id: row.id };
  }

  if (eventType === "message") {
    await finishAnsweredTurn(sb, {
      payload,
      conversationId: payload.conversation_id,
      session,
      tenantId,
      origin,
      content,
    });
  }

  await logChannelAction(sb, {
    tenantId,
    agentId: null,
    action:
      eventType === "approval_request"
        ? "channel_approval_request"
        : "channel_callback",
    details: {
      conversation_id: payload.conversation_id,
      session_id: payload.session_id ?? null,
      origin,
      event_type: eventType,
    },
  });

  return { duplicate: false, message_id: row.id };
}
