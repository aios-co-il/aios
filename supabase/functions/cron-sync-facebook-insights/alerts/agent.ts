import type { InsightsDb } from "../context.ts";

/** The tenant's first active AI agent (Carmen), which alert tasks go to. */
export async function activeAgent(
  supabase: InsightsDb,
  tenantId: string,
): Promise<{ id: string } | null> {
  const { data: agent } = await supabase
    .from("ai_agents")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  return agent as { id: string } | null;
}

/** Whether a task with this title was opened in the last seven days. */
export async function openedThisWeek(
  supabase: InsightsDb,
  tenantId: string,
  title: string,
): Promise<boolean> {
  const sevenDaysAgo = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { data: existing } = await supabase
    .from("agent_tasks")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("title", title)
    .gte("created_at", sevenDaysAgo)
    .limit(1);
  return !!existing && existing.length > 0;
}
