import { savedTurnMessages } from "../device-turn/saved-turn.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ChatTurn } from "../fast-lane/answer.ts";

/**
 * Saves the last 60 messages, joining a continuation answer to its paused turn. The answer keeps
 * the turn's reply_key, so the chat's own save of it (insertMessage) sees that it is there.
 */
export async function saveConversationTurn(
  supabase: DbClient,
  turn: {
    tenantId: string;
    userId: string;
    conversationId: string;
    history: Array<ChatTurn>;
    message: string | null;
    answer: string;
    replyKey: string | null;
  },
): Promise<void> {
  const messages = savedTurnMessages(turn.history, turn.message, turn.answer);
  const answer = messages.at(-1);
  const saved =
    answer && turn.replyKey
      ? [...messages.slice(0, -1), { ...answer, reply_key: turn.replyKey }]
      : messages;
  const { error } = await supabase
    .from("ai_conversations")
    .update({ messages: saved, updated_at: new Date().toISOString() })
    .eq("id", turn.conversationId)
    .eq("user_id", turn.userId)
    .eq("tenant_id", turn.tenantId);

  if (error) {
    console.error("[AGENT] conversation persistence failed:", error.message);
  }
}
