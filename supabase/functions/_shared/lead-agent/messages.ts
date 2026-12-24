// The stored messages of one private chat, as the lead agent reads them.
import type { DbClient } from "../supabase-clients.ts";
import { toGatewayPhone } from "../telephony/phone.ts";

/** The most rows PostgREST returns for one read. */
export const MAX_ROWS = 1000;

const HISTORY_MS = 30 * 24 * 60 * 60_000;

/** One stored message of the chat. */
export type MessageRow = {
  id: string;
  direction: string;
  message_text: string | null;
  send_kind: string | null;
  created_at: string | null;
};

/** One private chat: a phone on one line of the org. */
export type Chat = { tenantId: string; integrationId: string; phone: string };

/**
 * The chat's stored messages of the last 30 days, in no order, with what a person typed on the
 * line's own phone; throws when a read fails.
 */
export async function loadLeadChat(
  db: DbClient,
  chat: Chat,
  now: number,
): Promise<Array<MessageRow>> {
  const since = new Date(now - HISTORY_MS);
  const [stored, typed] = await Promise.all([
    loadMessages(db, chat, since),
    loadTypedOnPhone(db, chat, since),
  ]);
  // An echo of a message AIOS itself sent is not a person's.
  const sent = new Set(
    stored.filter((row) => row.direction !== "inbound").map(textOf),
  );
  return [...stored, ...typed.filter((row) => !sent.has(textOf(row)))];
}

/** The chat's messages stored under its phone since then, in no order; throws when the read fails. */
export async function loadMessages(
  db: DbClient,
  chat: Chat,
  since: Date,
): Promise<Array<MessageRow>> {
  const gatewayPhone = toGatewayPhone(chat.phone);
  // Sorted here: an ORDER BY makes the planner walk every message by date instead of this phone's.
  const { data, error } = await db
    .from("chat_messages")
    .select("id, direction, message_text, send_kind, created_at")
    .eq("tenant_id", chat.tenantId)
    .eq("integration_id", chat.integrationId)
    .in("sender_phone", [gatewayPhone, `0${gatewayPhone.slice(3)}`])
    .is("group_id", null)
    .gte("created_at", since.toISOString())
    .limit(MAX_ROWS);
  if (error) {
    throw new Error(`lead agent: chat: ${error.message}`);
  }
  return data ?? [];
}

/**
 * What a person wrote to this phone from the line's own phone, marked as a person's chat message.
 * The gateway webhook stores these with an empty sender_phone; only the payload names the recipient.
 */
async function loadTypedOnPhone(
  db: DbClient,
  chat: Chat,
  since: Date,
): Promise<Array<MessageRow>> {
  const { data, error } = await db
    .from("chat_messages")
    .select("id, direction, message_text, created_at")
    .eq("tenant_id", chat.tenantId)
    .eq("integration_id", chat.integrationId)
    .eq("direction", "outbound")
    .eq("sender_phone", "")
    .eq("raw_provider_data->>recipientPhone", toGatewayPhone(chat.phone))
    .is("group_id", null)
    .gte("created_at", since.toISOString())
    .limit(MAX_ROWS);
  if (error) {
    throw new Error(`lead agent: phone messages: ${error.message}`);
  }
  return (data ?? []).map((row) => ({ ...row, send_kind: "chat" }));
}

/** When the message was sent, in ms. */
export function sentAt(row: MessageRow): number {
  return Date.parse(row.created_at ?? "") || 0;
}

/** The message without outer spaces; "" for one with no words. */
export function textOf(row: MessageRow): string {
  return row.message_text?.trim() ?? "";
}
