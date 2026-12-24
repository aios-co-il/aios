import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  conversationTurns,
  type LastConversation,
} from "./last-conversation.ts";

/** The latest turns of the caller's private WhatsApp chat with their project, and which chat it is. */
export type WhatsAppChat = {
  conversationId: string;
  turns: LastConversation["turns"];
};

const RECENT_TURNS = 10;
const RECALL_WINDOW_MS = 72 * 60 * 60 * 1000;

/**
 * What the caller and their projects last wrote to each other in the private WhatsApp chat,
 * within three days, so a call goes on from it (one Lilo on every channel). A bound group's
 * messages are kept in the same conversation, so only those marked private are read. Never throws: on a failed read, none.
 */
export async function loadWhatsAppChat(
  db: DbClient,
  userId: string,
  tenantId: string,
  now: Date = new Date(),
): Promise<WhatsAppChat | null> {
  const since = new Date(now.getTime() - RECALL_WINDOW_MS).toISOString();
  const { data: request, error } = await db
    .from("carmen_project_requests")
    .select("conversation_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("channel", "whatsapp")
    .eq("reply_whatsapp->>is_group", "false")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return unread(error.message);
  }
  if (!request?.conversation_id) {
    return null;
  }

  const { data: newestFirst, error: chatError } = await db
    .from("ai_conversation_messages")
    .select("role, content")
    .eq("tenant_id", tenantId)
    .eq("conversation_id", request.conversation_id)
    .eq("metadata->>private_chat", "true")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(RECENT_TURNS);
  if (chatError) {
    return unread(chatError.message);
  }
  const turns = conversationTurns(newestFirst.reverse());
  return turns.length > 0
    ? { conversationId: request.conversation_id, turns }
    : null;
}

/** The voice instructions' section with the chat's last messages. */
export function whatsAppChatInstructions(chat: WhatsAppChat): string {
  return [
    "=== ההודעות האחרונות ביניכם בוואטסאפ ===",
    ...chat.turns.map(
      (t) => `- ${t.role === "user" ? "המשתמש" : "את"}: ${t.content}`,
    ),
    "זו אותה שיחה איתך, רק בכתב. כשהמשתמש מתייחס למה שנכתב שם, המשיכי משם. אל תפתחי את זה מיוזמתך.",
  ].join("\n");
}

/** Logs why the chat was not read. */
function unread(reason: string): null {
  console.error("[carmen-realtime-session] whatsapp chat read failed", reason);
  return null;
}
