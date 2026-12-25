import { fetchRecentChatContext } from "../../carmen/whatsapp-session/chat-context.ts";
import { sessionHistoryEntries } from "../../carmen-session-history.ts";
import type { DbClient } from "../../supabase-clients.ts";

const MAX_MESSAGES = 6;
const MAX_MESSAGE_CHARS = 300;
// An older conversation is about something else.
const WINDOW_HOURS = 2;

/**
 * The last messages of a WhatsApp chat, oldest first: a group's own messages, or Carmen's session
 * in a private chat. A private chat is never looked up by phone (see fetchRecentChatContext).
 */
export async function recentWhatsAppMessages(
  supabase: DbClient,
  tenantId: string,
  chatId: string,
): Promise<Array<string>> {
  if (chatId.endsWith("@g.us")) {
    const messages = await fetchRecentChatContext(
      supabase,
      tenantId,
      chatId,
      true,
      null,
      MAX_MESSAGES,
      WINDOW_HOURS / 24,
    );
    return lastTexts(messages);
  }

  const { data, error } = await supabase
    .from("carmen_whatsapp_sessions")
    .select("conversation_history")
    .eq("tenant_id", tenantId)
    .eq("chat_id", chatId)
    .gte("last_message_at", windowStart())
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[live-correction] session not read", error.message);
  }
  return lastTexts(sessionHistoryEntries(data?.conversation_history));
}

/** The last messages of the user's latest chat with the agent, in the app or on the site. */
export async function recentAppMessages(
  supabase: DbClient,
  tenantId: string,
  userId: string,
): Promise<Array<string>> {
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("messages")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .gte("updated_at", windowStart())
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[live-correction] conversation not read", error.message);
  }
  return lastTexts(sessionHistoryEntries(data?.messages));
}

function windowStart(): string {
  return new Date(Date.now() - WINDOW_HOURS * 60 * 60 * 1000).toISOString();
}

function lastTexts(messages: Array<{ content: string }>): Array<string> {
  return messages
    .slice(-MAX_MESSAGES)
    .map((message) => message.content.slice(0, MAX_MESSAGE_CHARS));
}
