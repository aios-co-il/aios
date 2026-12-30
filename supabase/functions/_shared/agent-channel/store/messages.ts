import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { readStoredDispatch } from "./dispatch-result.ts";
import type { ConversationMessageRow } from "../types.ts";
import { holdsTurnAnswer } from "./turn-answer.ts";

export async function insertMessage(
  sb: SupabaseClient,
  row: {
    tenant_id: string;
    conversation_id: string;
    role: string;
    speaker?: string | null;
    channel?: string | null;
    content: string;
    event_type?: string;
    external_message_id?: string | null;
    correlation_id?: string | null;
    idempotency_key?: string | null;
    metadata?: Record<string, unknown>;
  },
  /** For the answer of a run that may have written its whole turn to `messages` itself. */
  options: { answerMayBeSaved?: boolean } = {},
): Promise<{ row: ConversationMessageRow; duplicate: boolean }> {
  const payload = {
    tenant_id: row.tenant_id,
    conversation_id: row.conversation_id,
    role: row.role,
    speaker: row.speaker ?? null,
    channel: row.channel ?? null,
    content: row.content,
    event_type: row.event_type ?? "message",
    external_message_id: row.external_message_id ?? null,
    correlation_id: row.correlation_id ?? null,
    idempotency_key: row.idempotency_key ?? null,
    metadata: row.metadata ?? {},
  };
  const { data, error } = await sb
    .from("ai_conversation_messages")
    .insert(payload)
    .select("*")
    .single();
  if (error) {
    const code = (error as any).code;
    if (code === "23505" && row.idempotency_key) {
      const { data: existing } = await sb
        .from("ai_conversation_messages")
        .select("*")
        .eq("tenant_id", row.tenant_id)
        .eq("idempotency_key", row.idempotency_key)
        .maybeSingle();
      if (existing) {
        return { row: existing as ConversationMessageRow, duplicate: true };
      }
    }
    if (code === "23503" && String(error.message).includes("conversation_id")) {
      throw new Error(
        `conversation_id ${row.conversation_id} does not exist in ai_conversations`,
      );
    }
    throw new Error(`insert message failed: ${error.message}`);
  }
  await appendJsonbMessage(
    sb,
    row.conversation_id,
    {
      role: row.role,
      content: row.content,
      speaker: row.speaker,
      channel: row.channel,
      input_mode: row.metadata?.input_mode,
      delivery_mode: row.metadata?.delivery_mode,
    },
    options.answerMayBeSaved
      ? (current) => holdsTurnAnswer(current, row.content)
      : undefined,
  );
  return { row: data as ConversationMessageRow, duplicate: false };
}

async function appendJsonbMessage(
  sb: SupabaseClient,
  conversationId: string,
  msg: Record<string, unknown>,
  alreadyHeld?: (current: Array<unknown>) => boolean,
): Promise<void> {
  const { data } = await sb
    .from("ai_conversations")
    .select("messages")
    .eq("id", conversationId)
    .maybeSingle();
  const current = Array.isArray(data?.messages) ? data!.messages : [];
  if (alreadyHeld?.(current)) {
    return;
  }
  await sb
    .from("ai_conversations")
    .update({
      messages: [...current, msg],
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId);
}

export async function findMessageByIdempotency(
  sb: SupabaseClient,
  tenantId: string,
  key: string,
): Promise<ConversationMessageRow | null> {
  const { data } = await sb
    .from("ai_conversation_messages")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("idempotency_key", key)
    .maybeSingle();
  return (data as ConversationMessageRow) || null;
}

export function duplicateSendResult(
  existing: Pick<ConversationMessageRow, "metadata">,
) {
  const dispatch = existing.metadata?.dispatch;

  if (!dispatch) {
    return null;
  }

  return readStoredDispatch(dispatch);
}
