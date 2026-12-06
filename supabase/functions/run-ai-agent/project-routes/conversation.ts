import type { DbClient } from "../../_shared/supabase-clients.ts";
import { insertMessage } from "../../_shared/agent-channel/store.ts";
import type { ProjectRoute } from "./match.ts";

/**
 * The conversation a WhatsApp request and its answers are kept in: one per user and project,
 * "WhatsApp · <label>", like the WhatsApp direct channels. The user's message is saved there.
 * Select-then-insert: ai_conversations has no unique key on its title.
 */
export async function whatsAppProjectConversation(
  sb: DbClient,
  args: {
    tenantId: string;
    userId: string;
    agentId: string | null;
    route: ProjectRoute;
    content: string;
  },
): Promise<string> {
  const title = `WhatsApp · ${args.route.label}`;
  const { data: existing, error: readError } = await sb
    .from("ai_conversations")
    .select("id")
    .eq("tenant_id", args.tenantId)
    .eq("user_id", args.userId)
    .eq("title", title)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) {
    throw new Error(`project conversation lookup: ${readError.message}`);
  }
  const conversationId =
    existing?.id ?? (await createConversation(sb, { ...args, title }));

  await insertMessage(sb, {
    tenant_id: args.tenantId,
    conversation_id: conversationId,
    role: "user",
    speaker: "user",
    channel: "internal",
    content: args.content,
    metadata: { origin_surface: "whatsapp", project_label: args.route.label },
  });
  return conversationId;
}

/** Opens the user's WhatsApp conversation with a project. */
async function createConversation(
  sb: DbClient,
  args: {
    tenantId: string;
    userId: string;
    agentId: string | null;
    title: string;
  },
): Promise<string> {
  const { data, error } = await sb
    .from("ai_conversations")
    .insert({
      tenant_id: args.tenantId,
      user_id: args.userId,
      agent_id: args.agentId,
      title: args.title,
      messages: [],
      status: "idle",
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`project conversation: ${error.message}`);
  }
  return data.id;
}
