import type { ToolExecutionContext } from "../tool-context.ts";

/**
 * Client names for marketing work items, by client id. marketing_work_items has
 * no foreign key to clients (20261103110000_restore_lost_constraints.sql), so
 * PostgREST cannot embed clients(name) and the names are read in a second query.
 */
export async function loadWorkItemClientNames(
  context: Pick<ToolExecutionContext, "supabase" | "tenantId">,
  clientIds: Array<string | null>,
): Promise<Map<string, string>> {
  const ids = [...new Set(clientIds.filter((id): id is string => !!id))];
  if (ids.length === 0) {
    return new Map();
  }
  const { data, error } = await context.supabase
    .from("clients")
    .select("id, name")
    .eq("tenant_id", context.tenantId)
    .in("id", ids);
  if (error) {
    throw error;
  }
  return new Map((data ?? []).map((client) => [client.id, client.name]));
}
