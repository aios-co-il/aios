import type { DbClient } from "../supabase-clients.ts";

/** Finds or creates the sticky WhatsApp conversation for one agent label. */
export async function openWhatsAppConversation(
  sb: DbClient,
  args: {
    tenantId: string;
    userId: string;
    agentId: string;
    brainRouteId: string;
    routingMode: string;
    title: string;
  },
): Promise<string> {
  const { data: existing } = await sb
    .from("ai_conversations")
    .select("id")
    .eq("tenant_id", args.tenantId)
    .eq("user_id", args.userId)
    .eq("brain_route_id", args.brainRouteId)
    .eq("title", args.title)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing?.id) {
    return String(existing.id);
  }
  const { data, error } = await sb
    .from("ai_conversations")
    .insert({
      user_id: args.userId,
      tenant_id: args.tenantId,
      title: args.title,
      messages: [],
      agent_id: args.agentId,
      brain_route_id: args.brainRouteId,
      routing_mode: args.routingMode,
      status: "idle",
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(
      `Failed to create WhatsApp conversation: ${error?.message || "unknown"}`,
    );
  }
  return String(data.id);
}
