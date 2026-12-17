import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { HistoryItem } from "./history.ts";

export const ASK_CARMEN_CONVERSATION_STALE_MS = 30 * 24 * 60 * 60 * 1000;

export async function resolveAskCarmenConversation(
  supabase: SupabaseClient,
  opts: {
    tenantId: string;
    userId: string;
    conversationId: string | null;
    conversationHistory: Array<HistoryItem>;
  },
): Promise<{
  conversationId: string | null;
  conversationHistory: Array<HistoryItem>;
  staleNote: string | null;
}> {
  const { tenantId, userId, conversationHistory } = opts;
  const conversationId = opts.conversationId?.trim() || null;
  if (!conversationId) {
    return { conversationId: null, conversationHistory, staleNote: null };
  }

  const { data, error } = await supabase
    .from("ai_conversations")
    .select("id, updated_at")
    .eq("id", conversationId)
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return {
      conversationId: null,
      conversationHistory: [],
      staleNote:
        "Previous conversation_id was missing or could not be loaded — started a fresh Carmen thread.",
    };
  }

  const updatedAt = new Date(String(data.updated_at)).getTime();
  if (
    Number.isNaN(updatedAt) ||
    Date.now() - updatedAt > ASK_CARMEN_CONVERSATION_STALE_MS
  ) {
    return {
      conversationId: null,
      conversationHistory: [],
      staleNote:
        "The conversation was last updated more than 30 days ago — started a fresh Carmen thread.",
    };
  }

  return { conversationId, conversationHistory, staleNote: null };
}
