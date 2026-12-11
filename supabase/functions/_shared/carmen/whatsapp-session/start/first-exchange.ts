import type { SessionTurn } from "../../../carmen-session-history.ts";
import { syncCarmenToAIConversation } from "../conversation-sync.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import type { RoutedTurn } from "../turn/contracts.ts";

/**
 * Saves the new session's first reply to its history, so the echo guard catches
 * the provider mirroring it back, then sends it and mirrors it to the app.
 */
export async function saveFirstExchange(
  turn: RoutedTurn,
  session: CarmenSessionRow,
  history: Array<SessionTurn>,
  reply: string,
): Promise<void> {
  await turn.supabase
    .from("carmen_whatsapp_sessions")
    .update({
      conversation_history: history,
      last_message_at: new Date().toISOString(),
    })
    .eq("id", session.id);
  await turn.routedSend(turn.chatId, reply);
  await syncCarmenToAIConversation(turn.supabase, session, history);
}
