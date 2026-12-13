import type { ToolExecutionContext } from "../../tool-context.ts";
import { MCP_ONLY_ERROR } from "./surface.ts";
import { type CreateArgs, type ScheduleInput, scheduleInput } from "./input.ts";

/**
 * A WhatsApp schedule for one client's table report, as the table's schedule
 * dialog saves it. The caller owns it (created_by), so the worker sends from
 * a line that caller may use. The client, table and group must be the
 * tenant's, and a table already scheduled for the client is refused.
 */
export async function executeCreateReportSchedule(
  args: CreateArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, userId, surface } = context;

  if (surface !== "agent_direct") {
    return { success: false, error: MCP_ONLY_ERROR };
  }
  const input = scheduleInput(args);
  if ("error" in input) {
    console.warn("[create_report_schedule] refused input", input.error);
    return { success: false, error: input.error };
  }
  const owned = await ownedTargets(context, input);
  if (owned) {
    console.warn("[create_report_schedule] refused target", owned);
    return { success: false, error: owned };
  }

  const { data, error } = await supabase
    .from("report_schedules")
    .insert({
      tenant_id: tenantId,
      client_id: input.clientId,
      target_type: "table",
      table_id: input.tableId,
      frequency: input.frequency,
      day_of_week: input.frequency === "weekly" ? input.dayOfWeek : null,
      day_of_month: input.frequency === "monthly" ? input.dayOfMonth : null,
      send_time: input.sendTime,
      channels: ["whatsapp"],
      whatsapp_group_id: input.groupId,
      message: input.message,
      enabled: input.enabled,
      created_by: userId,
    })
    .select("id, enabled, next_run_at")
    .single();
  if (error) {
    throw error;
  }

  return { success: true, schedule: data };
}

/** Null when the client, table and group are the tenant's and the table is not scheduled yet; else why not. */
async function ownedTargets(
  { supabase, tenantId }: ToolExecutionContext,
  input: ScheduleInput,
): Promise<string | null> {
  const [client, table, group, existing] = await Promise.all([
    supabase
      .from("clients")
      .select("id, whatsapp_group_id")
      .eq("id", input.clientId)
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .from("crm_tables")
      .select("id, client_id")
      .eq("id", input.tableId)
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    input.groupId
      ? supabase
          .from("whatsapp_groups")
          .select("id")
          .eq("id", input.groupId)
          .eq("tenant_id", tenantId)
          .eq("is_blocked", false)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("report_schedules")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("client_id", input.clientId)
      .eq("table_id", input.tableId)
      .limit(1),
  ]);
  for (const reply of [client, table, group, existing]) {
    if (reply.error) {
      throw reply.error;
    }
  }

  if (!client.data) {
    return "הלקוח לא נמצא בארגון";
  }
  if (
    !table.data ||
    (table.data.client_id && table.data.client_id !== input.clientId)
  ) {
    return "הטבלה לא נמצאה בארגון או שייכת ללקוח אחר";
  }
  if (input.groupId && !group.data) {
    return "הקבוצה לא נמצאה או חסומה. אפשר list_wa_groups";
  }
  if (!input.groupId && !client.data.whatsapp_group_id) {
    return "ללקוח אין קבוצת וואטסאפ: צריך whatsapp_group_id מ-list_wa_groups";
  }
  if (existing.data?.length) {
    return `לטבלה כבר יש תזמון ללקוח הזה (${existing.data[0].id}). אפשר send_report_now`;
  }
  return null;
}
