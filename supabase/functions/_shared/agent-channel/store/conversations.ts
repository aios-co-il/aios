import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { nameChatTopicLater } from "../../carmen/chat-topic.ts";
import type { BrainRouteRow, ConversationStatus } from "../types.ts";

export async function ensureConversation(
  sb: SupabaseClient,
  args: {
    conversationId?: string | null;
    tenantId: string;
    userId: string;
    agentId: string | null;
    route: BrainRouteRow;
    title: string;
  },
): Promise<{ id: string; status: ConversationStatus }> {
  if (args.conversationId) {
    const { data } = await sb
      .from("ai_conversations")
      .select("id, status, tenant_id")
      .eq("id", args.conversationId)
      .maybeSingle();
    if (data && data.tenant_id === args.tenantId) {
      await sb
        .from("ai_conversations")
        .update({
          agent_id: args.agentId,
          brain_route_id: args.route.id,
          routing_mode: args.route.route_type,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.id);
      return {
        id: data.id,
        status: (data.status as ConversationStatus) || "idle",
      };
    }
  }
  const { data, error } = await sb
    .from("ai_conversations")
    .insert({
      user_id: args.userId,
      tenant_id: args.tenantId,
      title: args.title.slice(0, 60),
      messages: [],
      agent_id: args.agentId,
      brain_route_id: args.route.id,
      routing_mode: args.route.route_type,
      status: "idle",
    })
    .select("id, status")
    .single();
  if (error || !data) {
    throw new Error(
      `Failed to create conversation: ${error?.message || "unknown"}`,
    );
  }
  nameChatTopicLater(sb, {
    tenantId: args.tenantId,
    conversationId: data.id,
    firstMessage: args.title,
    provisional: args.title.slice(0, 60),
  });
  return { id: data.id, status: "idle" };
}

export async function setConversationStatus(
  sb: SupabaseClient,
  conversationId: string,
  status: ConversationStatus,
  extra?: Record<string, unknown>,
): Promise<void> {
  await sb
    .from("ai_conversations")
    .update({ status, ...(extra || {}), updated_at: new Date().toISOString() })
    .eq("id", conversationId);
}
