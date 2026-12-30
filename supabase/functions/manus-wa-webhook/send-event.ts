// The gateway's events about a message AIOS sent: a delivery receipt, and the
// outcome of a message that the gateway accepted first and sent on its line's
// turn (`paced`).
import type { Json } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The fields these events carry. */
export type SendEvent = {
  event?: unknown;
  messageId?: unknown;
  ack?: unknown;
  status?: unknown;
  error?: unknown;
};

export type SendEventAnswer = { body: Record<string, unknown>; status: number };

const RECEIVED: SendEventAnswer = { body: { received: true }, status: 200 };

/** Read-receipt level from which the recipient has read the message. */
const ACK_READ = 3;

/** Records a send event of the line's org; null when the payload is another event. */
export async function recordSendEvent(
  db: DbClient,
  tenantId: string,
  payload: SendEvent,
): Promise<SendEventAnswer | null> {
  if (payload.event !== "message_ack" && payload.event !== "send_result") {
    return null;
  }
  const messageId = payload.messageId ? String(payload.messageId) : null;
  if (!messageId) {
    return RECEIVED;
  }
  if (payload.event === "message_ack") {
    await markRead(db, tenantId, messageId, Number(payload.ack));

    return RECEIVED;
  }
  const failure =
    payload.status === "failed"
      ? String(payload.error || "the message was not sent")
      : null;
  const inChat = await markChatMessage(db, tenantId, messageId, failure);
  const inLogs = failure
    ? await markFailedInLogs(db, tenantId, messageId, failure)
    : false;

  // The gateway repeats a 404: the sender may not have saved the message yet.
  return inChat || inLogs
    ? RECEIVED
    : { body: { error: "message not found" }, status: 404 };
}

/** The chat rows of the message; a repeated save can leave two. */
async function findChatMessages(
  db: DbClient,
  tenantId: string,
  messageId: string,
) {
  const { data, error } = await db
    .from("chat_messages")
    .select("id, read_at, raw_provider_data")
    .eq("tenant_id", tenantId)
    .eq("provider", "manus_wa")
    .eq("raw_provider_data->>messageId", messageId);
  throwOn(error);

  return data ?? [];
}

async function markRead(
  db: DbClient,
  tenantId: string,
  messageId: string,
  ack: number,
): Promise<void> {
  if (!(ack >= ACK_READ)) {
    return;
  }
  for (const message of await findChatMessages(db, tenantId, messageId)) {
    if (message.read_at) {
      continue;
    }
    const { error } = await db
      .from("chat_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("tenant_id", tenantId)
      .eq("id", message.id);
    throwOn(error);
  }
}

/** Puts the outcome where the chat screen reads it; false when the chat has no such message. */
async function markChatMessage(
  db: DbClient,
  tenantId: string,
  messageId: string,
  failure: string | null,
): Promise<boolean> {
  const outcome: Record<string, Json> = failure
    ? { delivery_status: "failed", delivery_error: { message: failure } }
    : { delivery_status: "sent" };
  const messages = await findChatMessages(db, tenantId, messageId);
  for (const { id, raw_provider_data: saved } of messages) {
    const kept =
      saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    const { error } = await db
      .from("chat_messages")
      .update({ raw_provider_data: { ...kept, ...outcome } })
      .eq("tenant_id", tenantId)
      .eq("id", id);
    throwOn(error);
  }

  return messages.length > 0;
}

/** Turns "sent" into "failed" where a sender logged the accepted message. */
async function markFailedInLogs(
  db: DbClient,
  tenantId: string,
  messageId: string,
  failure: string,
): Promise<boolean> {
  const failed = { status: "failed", error: failure };
  const [recipients, sendAs] = await Promise.all([
    db
      .from("broadcast_recipients")
      .update(failed)
      .eq("tenant_id", tenantId)
      .eq("provider_message_id", messageId)
      .select("id"),
    db
      .from("claude_send_as_log")
      .update(failed)
      .eq("tenant_id", tenantId)
      // One row may hold several messages: a text and its files, comma-joined.
      .like("provider_message_id", `%${escapeLike(messageId)}%`)
      .select("id"),
  ]);
  throwOn(recipients.error);
  throwOn(sendAs.error);

  return Boolean(recipients.data?.length || sendAs.data?.length);
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

function throwOn(error: { message: string } | null): void {
  if (error) {
    throw new Error(`send event not recorded: ${error.message}`);
  }
}
