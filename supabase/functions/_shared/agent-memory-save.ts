import { aiEmbed } from "./ai.ts";

/**
 * Save a Carmen memory directly (used by save_memory tool to keep agent_memory in sync).
 */
export async function saveAgentMemory(opts: {
  supabase: any;
  tenant_id: string;
  agent_id: string;
  category: string;
  title: string;
  summary: string;
  importance?: number;
  metadata?: any;
}) {
  try {
    if (!opts.summary?.trim() || !opts.agent_id) {
      return;
    }
    const category = opts.category || "fact";
    const title = String(opts.title || opts.category).slice(0, 200);
    const summary = String(opts.summary).slice(0, 2000);
    const paidBy = opts.tenant_id;
    const emb = await aiEmbed(`${title}\n${summary}`, { paidBy });
    const row = {
      tenant_id: opts.tenant_id,
      agent_id: opts.agent_id,
      category,
      title,
      summary,
      summary_embedding: emb,
      importance: Math.min(100, Math.max(1, opts.importance ?? 70)),
      metadata: opts.metadata || {},
      updated_at: new Date().toISOString(),
    };
    const isInstruction =
      category === "instructions" || category === "instruction";
    if (isInstruction) {
      // The same person's instruction: another's with the same key stays as it is.
      const { data: existing } = await opts.supabase
        .from("agent_memory")
        .select("id")
        .eq("tenant_id", opts.tenant_id)
        .eq("agent_id", opts.agent_id)
        .eq("category", category)
        .eq("title", title)
        .filter(
          "metadata->>user_id",
          opts.metadata?.user_id ? "eq" : "is",
          opts.metadata?.user_id ?? null,
        )
        .limit(1)
        .maybeSingle();
      if (existing?.id) {
        const { error } = await opts.supabase
          .from("agent_memory")
          .update(row)
          .eq("id", existing.id);
        if (error) {
          throw error;
        }
      } else {
        const { error } = await opts.supabase.from("agent_memory").insert(row);
        if (error) {
          throw error;
        }
      }
      return;
    }
    await opts.supabase.from("agent_memory").insert(row);
  } catch (e) {
    console.error("[agent-memory] save error:", (e as any)?.message);
  }
}
