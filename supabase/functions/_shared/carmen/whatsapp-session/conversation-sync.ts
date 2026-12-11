import type { DbClient } from "../../supabase-clients.ts";
import type { CarmenSessionRow } from "./contracts.ts";
import {
  conversationMirrorMessages,
  type SessionTurn,
} from "../../carmen-session-history.ts";

export async function syncCarmenToAIConversation(
  supabase: DbClient,
  session: Pick<
    CarmenSessionRow,
    | "id"
    | "connection_user_id"
    | "tenant_id"
    | "ai_conversation_id"
    | "sender_name"
    | "phone"
  >,
  conversationHistory: Array<SessionTurn>,
): Promise<string | null> {
  try {
    const userId = session.connection_user_id;
    const tenantId = session.tenant_id;
    if (!userId || !tenantId) {
      return null;
    }

    const messages = conversationMirrorMessages(conversationHistory);

    if (session.ai_conversation_id) {
      await supabase
        .from("ai_conversations")
        .update({ messages, updated_at: new Date().toISOString() })
        .eq("id", session.ai_conversation_id);
      return session.ai_conversation_id;
    }

    const title = `שיחת WhatsApp — ${session.sender_name || session.phone || "לא ידוע"}`;
    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: userId, tenant_id: tenantId, title, messages })
      .select("id")
      .single();

    if (error || !data) {
      console.error("Failed to create ai_conversation:", error);
      return null;
    }

    await supabase
      .from("carmen_whatsapp_sessions")
      .update({ ai_conversation_id: data.id })
      .eq("id", session.id);
    return data.id;
  } catch (e) {
    console.error("syncCarmenToAIConversation error:", e);
    return null;
  }
}
