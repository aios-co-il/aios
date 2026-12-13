import type { ToolExecutionContext } from "../../tool-context.ts";

type ListArgs = { client_id?: string };

/** The tenant's report schedules, with each client's and table's name. */
export async function executeListReportSchedules(
  args: ListArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId } = context;

  let query = supabase
    .from("report_schedules")
    .select(
      "id, client_id, target_type, table_id, dashboard_id, enabled, frequency, day_of_week, day_of_month, send_time, timezone, channels, whatsapp_group_id, message, next_run_at, last_run_at, clients(name), crm_tables(name)",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (args.client_id) {
    query = query.eq("client_id", args.client_id);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }

  return {
    count: data.length,
    schedules: data.map(({ clients, crm_tables, ...row }) => ({
      ...row,
      client_name: clients?.name ?? null,
      table_name: crm_tables?.name ?? null,
    })),
  };
}
