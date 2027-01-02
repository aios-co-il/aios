/**
 * What an org's own Claude is told about the chat (AIOS × Claude stage 1): every fire opens a new
 * session that remembers nothing, so the message goes with the last ones of the same private chat
 * on the same line, and, for the member's own message, with what they just said in the app, in a
 * call or in Claude (own-thread.ts). Never another person's chat or another org.
 */
import { conversationOf } from "../lead-agent/conversation.ts";
import { loadMessages } from "../lead-agent/messages.ts";
import type { DbClient } from "../supabase-clients.ts";
import { recentOwnThread, threadLines } from "./own-thread.ts";

const HISTORY_MS = 2 * 60 * 60 * 1000;
const HISTORY_MESSAGES = 10;
const MESSAGE_CHARS = 1500;

/** The private chat a message came from. */
type Chat = {
  tenantId: string;
  integrationId: string;
  senderPhone: string;
  /** The message itself, already stored with the chat. */
  messageText: string;
};

/**
 * The text to fire with the chat's recent messages and, when the Claude's owner wrote it, with what
 * they just said in the other places.
 */
export async function withBackground(
  sb: DbClient,
  chat: Chat,
  ownerUserId: string | null,
  text: string,
): Promise<string> {
  const withChat = await withRecentChat(sb, chat, text);
  const thread = ownerUserId
    ? await recentOwnThread(sb, {
        tenantId: chat.tenantId,
        userId: ownerUserId,
        phone: chat.senderPhone,
      })
    : [];
  const elsewhere = thread.filter((said) => said.surface !== "whatsapp");
  return elsewhere.length
    ? `מה שנאמר לאחרונה במקומות אחרים, לרקע בלבד:\n${threadLines(elsewhere)}\n\n${withChat}`
    : withChat;
}

/** The text to fire with the chat's recent messages before it; the text alone when unread. */
async function withRecentChat(
  sb: DbClient,
  chat: Chat,
  text: string,
): Promise<string> {
  try {
    const now = Date.now();
    const rows = await loadMessages(
      sb,
      {
        tenantId: chat.tenantId,
        integrationId: chat.integrationId,
        phone: chat.senderPhone,
      },
      new Date(now - HISTORY_MS),
    );
    const turns = conversationOf(rows, now).turns;
    const last = turns.at(-1);
    const isThisMessage =
      last?.role === "user" && last.content === chat.messageText.trim();
    const earlier = (isThisMessage ? turns.slice(0, -1) : turns).slice(
      -HISTORY_MESSAGES,
    );
    if (earlier.length === 0) {
      return text;
    }
    const lines = earlier.map(
      (turn) =>
        `${turn.role === "user" ? "המשתמש" : "כרמן"}: ${turn.content.slice(0, MESSAGE_CHARS)}`,
    );
    return `ההודעות הקודמות בשיחה, לרקע בלבד:\n${lines.join("\n")}\n\nההודעה החדשה, לענות עליה:\n${text}`;
  } catch (error) {
    console.error("[claude-byo] recent chat not read:", error);
    return text;
  }
}
