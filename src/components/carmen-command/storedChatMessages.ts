import { supabase } from "@/integrations/supabase/client";

/** Load stored messages; a failed request leaves the chat empty until realtime replies arrive. */
export async function storedChatMessages(conversationId: string) {
  try {
    const { data, error } = await supabase
      .from("ai_conversation_messages")
      .select(
        "id, role, content, speaker, channel, metadata, idempotency_key, created_at",
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[carmen-chat] stored messages unavailable", error);
    }
    return data ?? [];
  } catch (error) {
    console.error("[carmen-chat] stored messages unavailable", error);
    return [];
  }
}
