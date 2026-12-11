/** The agent fields run-agent-task reads; ai_agents rows carry more. */
type AgentRow = Record<string, any>;

/**
 * The agent that runs a task: the task's own agent, else any active agent, and
 * in both cases only an agent of the task's tenant. Without a tenant there is
 * no agent, so the task fails instead of running under another tenant's agent.
 */
export async function findTaskAgent(
  supabase: any,
  task: { agent_id?: string | null; tenant_id?: string | null },
): Promise<AgentRow | null> {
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
