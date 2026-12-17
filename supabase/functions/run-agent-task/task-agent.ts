/** The query seam used by production and the tenant-isolation fixture. */
interface AgentQuery<Row> {
  select(columns: string): AgentQuery<Row>;
  eq(column: string, value: string | boolean): AgentQuery<Row>;
  limit(count: number): AgentQuery<Row>;
  maybeSingle(): PromiseLike<{ data: Row | null }>;
}

interface AgentClient<Row> {
  from(table: "ai_agents"): { select(columns: string): AgentQuery<Row> };
}

/**
 * The agent that runs a task: the task's own agent, else any active agent, and
 * in both cases only an agent of the task's tenant. Without a tenant there is
 * no agent, so the task fails instead of running under another tenant's agent.
 */
export async function findTaskAgent<Row>(
  supabase: AgentClient<Row>,
  task: { agent_id?: string | null; tenant_id?: string | null },
): Promise<Row | null> {
  if (!task.tenant_id) {
    return null;
  }
  if (task.agent_id) {
    const { data: own } = await supabase
      .from("ai_agents")
      .select("*")
      .eq("id", task.agent_id)
      .eq("tenant_id", task.tenant_id)
      .maybeSingle();
    if (own) {
      return own;
    }
  }
  const { data: fallback } = await supabase
    .from("ai_agents")
    .select("*")
    .eq("tenant_id", task.tenant_id)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  return fallback ?? null;
}
