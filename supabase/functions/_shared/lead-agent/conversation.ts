import { toGatewayPhone } from "../telephony/phone.ts";
import type { DbClient } from "../supabase-clients.ts";

const HISTORY_DAYS = 30;
const HISTORY_TURNS = 24;
/** The most rows PostgREST returns for one read. */
const MAX_ROWS = 1000;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** A person who wrote to the lead from AIOS keeps the chat to themselves for this long. */
export const PERSON_HOLD_MS = 12 * 60 * MINUTE_MS;

/** More answers than this in ten minutes means two bots are talking to each other. */
export const MAX_REPLIES_TEN_MINUTES = 12;

/** The most answers one lead gets in a day: the ceiling on what one phone can cost. */
export const MAX_REPLIES_DAY = 60;

export type LeadTurn = { role: "user" | "assistant"; content: string };

/** What was said with one lead on one line, and whether the agent should stay out of it. */
export type LeadConversation = {
  turns: Array<LeadTurn>;
  newestInboundId: string | null;
  /** Why the agent does not answer now, or null when it may. */
  hold: "person_is_handling" | "too_many_replies" | null;
};

/** One stored message of the chat. */
export type MessageRow = {
  id: string;
  direction: string;
  message_text: string | null;
  send_kind: string | null;
  created_at: string | null;
};

type Chat = { tenantId: string; integrationId: string; phone: string };

/** The recent private chat with this phone on this line of the org; throws when the read fails. */
export async function loadConversation(
  db: DbClient,
  chat: Chat,
  now = Date.now(),
): Promise<LeadConversation> {
  const rows = await loadMessages(db, chat, now);
  const conversation = conversationOf(rows, now);
  // A full page may lack the newest messages, so nothing read from it is safe to answer.
  return rows.length < MAX_ROWS
    ? conversation
    : { ...conversation, hold: conversation.hold ?? "too_many_replies" };
}

/** The chat's stored messages of the last [historyMs], in no order; throws when the read fails. */
export async function loadMessages(
  db: DbClient,
  chat: Chat,
  now: number,
  historyMs = HISTORY_DAYS * DAY_MS,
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
    .gte("created_at", new Date(now - historyMs).toISOString())
    .limit(MAX_ROWS);
  if (error) {
    throw new Error(`lead agent: chat: ${error.message}`);
  }
  return data ?? [];
}

/** Reads the message rows as a conversation, oldest first. */
export function conversationOf(
  rows: Array<MessageRow>,
  now: number,
): LeadConversation {
  const messages = withoutMirrors(
    [...rows].sort((a, b) => sentAt(a) - sentAt(b)),
  );
  const inbound = messages.filter((row) => row.direction === "inbound");
  return {
    turns: messages.slice(-HISTORY_TURNS).map((row) => ({
      role: row.direction === "inbound" ? "user" : "assistant",
      content: textOf(row),
    })),
    newestInboundId: inbound.at(-1)?.id ?? null,
    hold: holdReason(messages, now),
  };
}

/**
 * Did the lead already write something after this text that nobody answered yet? Then that newer
 * message's own turn answers both, and the lead gets one reply to a burst.
 */
export function newerMessageAnswers(
  turns: Array<LeadTurn>,
  text: string,
): boolean {
  const lastReply = turns.findLastIndex((turn) => turn.role === "assistant");
  const unanswered = turns.slice(lastReply + 1).map((turn) => turn.content);
  return unanswered.at(-1) !== text.trim() && unanswered.includes(text.trim());
}

/** The gateway stores a second copy of what we send; one is enough. */
function withoutMirrors(rows: Array<MessageRow>): Array<MessageRow> {
  const kept: Array<MessageRow> = [];
  for (const row of rows) {
    const previous = kept.at(-1);
    const isMirror =
      row.direction !== "inbound" &&
      previous?.direction === row.direction &&
      textOf(previous) === textOf(row);
    if (textOf(row) && !isMirror) {
      kept.push(row);
    }
  }
  return kept;
}

/** When the message was sent, in ms. */
export function sentAt(row: MessageRow): number {
  return Date.parse(row.created_at ?? "") || 0;
}

function textOf(row: MessageRow): string {
  return row.message_text?.trim() ?? "";
}

function holdReason(
  messages: Array<MessageRow>,
  now: number,
): LeadConversation["hold"] {
  const sent = messages
    .filter((row) => row.direction !== "inbound")
    .map((row) => ({ kind: row.send_kind, age: now - sentAt(row) }));
  if (sent.some((row) => row.kind === "chat" && row.age < PERSON_HOLD_MS)) {
    return "person_is_handling";
  }
  return overReplyLimit(sent.map((row) => row.age)) ? "too_many_replies" : null;
}

/** Do messages of these ages (in ms) reach the most one lead may get? */
export function overReplyLimit(ages: Array<number>): boolean {
  const lastTenMinutes = ages.filter((age) => age < 10 * MINUTE_MS).length;
  const lastDay = ages.filter((age) => age < DAY_MS).length;
  return (
    lastTenMinutes >= MAX_REPLIES_TEN_MINUTES || lastDay >= MAX_REPLIES_DAY
  );
}
