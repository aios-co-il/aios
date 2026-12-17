import type { CallbackPayload } from "./types.ts";
import { speakerForOrigin, resolveCallbackOrigin } from "./logic.ts";
import { insertMessage, logChannelAction, serviceClient } from "./store.ts";
import { persistMeetingSummaryReply } from "../meeting-summary-cursor.ts";
import { resolveSession } from "./ingest/session.ts";
import { resolveIngestTargets } from "./ingest/resolve-targets.ts";
import { channelReplyNotFound } from "./ingest/errors.ts";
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

  const sb = serviceClient();
  const {
    conversationId,
    tenantId,
    session: sessionFromTargets,
  } = await resolveIngestTargets(sb, payload);
  const origin = resolveCallbackOrigin(
    payload.origin,
    sessionFromTargets?.provider,
  );
  const session =
    sessionFromTargets || (await resolveSession(sb, payload, origin));
  if (session && session.tenant_id !== tenantId) {
    throw channelReplyNotFound();
  }

  const eventType = payload.event_type || "message";
  const { row, duplicate } = await insertMessage(sb, {
    tenant_id: tenantId,
    conversation_id: conversationId,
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
      conversationId,
      origin,
      content,
    });
  }

  if (duplicate) {
    return { duplicate: true, message_id: row.id };
  }

  if (eventType === "message") {
    await finishAnsweredTurn(sb, {
      payload: {
        ...payload,
        conversation_id: conversationId,
        tenant_id: tenantId,
      },
      conversationId,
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
      conversation_id: conversationId,
      session_id: session?.id ?? payload.session_id ?? null,
      origin,
      event_type: eventType,
    },
  });

  return { duplicate: false, message_id: row.id };
}
