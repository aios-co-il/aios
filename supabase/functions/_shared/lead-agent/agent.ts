import {
  KNOWLEDGE_ITEM_LIMIT,
  knowledgePromptSection,
} from "../../run-ai-agent/run/append-run-agent-knowledge.ts";
import type { DbClient } from "../supabase-clients.ts";

/** The sales agent as its settings screen describes it. */
export type SalesAgent = {
  id: string;
  name: string;
  engine: string;
  talent: string | null;
  system_prompt: string | null;
  writing_style: string | null;
  /** The Knowledge tab as a prompt section; "" when it is empty. */
  knowledge: string;
};

/** The org's active agent with what its Knowledge tab holds, or null; throws when a read fails. */
export async function loadSalesAgent(
  db: DbClient,
  tenantId: string,
  agentId: string,
): Promise<SalesAgent | null> {
  const [agent, knowledge] = await Promise.all([
    db
      .from("ai_agents")
      .select("id, name, engine, talent, system_prompt, writing_style")
      .eq("id", agentId)
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .maybeSingle(),
    db
      .from("agent_knowledge_items")
      .select("title, content, kind, url")
      .eq("tenant_id", tenantId)
      .eq("agent_id", agentId)
      .order("updated_at", { ascending: false })
      .limit(KNOWLEDGE_ITEM_LIMIT),
  ]);
  const error = agent.error ?? knowledge.error;
  if (error) {
    throw new Error(`lead agent: agent: ${error.message}`);
  }
  return agent.data
    ? { ...agent.data, knowledge: knowledgePromptSection(knowledge.data ?? []) }
    : null;
}
