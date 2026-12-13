import type { ToolExecutionContext } from "../../tool-context.ts";
import { asUuidOrNull } from "../../../_shared/uuid.ts";
import { MCP_ONLY_ERROR } from "./surface.ts";

type SendNowArgs = { schedule_id: string };

/**
 * Makes an enabled schedule due now, so the scheduled-report-worker sends it
 * on its next run, the way it sends it on its date: same line, same link, a
 * report_deliveries row, and the cadence moves on from there. A schedule that
 * is off or running now is refused, so nothing is sent twice.
 */
export async function executeSendReportNow(
  args: SendNowArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, surface } = context;

  if (surface !== "agent_direct") {
    return { success: false, error: MCP_ONLY_ERROR };
  }
  const scheduleId = asUuidOrNull(args.schedule_id);
  if (!scheduleId) {
    console.warn("[send_report_now] refused a malformed schedule id");
    return { success: false, error: "מזהה תזמון לא תקין" };
  }

  const { data, error } = await supabase
    .from("report_schedules")
    .update({ next_run_at: new Date().toISOString() })
    .eq("id", scheduleId)
    .eq("tenant_id", tenantId)
    .eq("enabled", true)
    .is("locked_at", null)
    .select("id, client_id, channels")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    console.warn("[send_report_now] schedule not found, off or running", {
      scheduleId,
    });
    return {
      success: false,
      error:
        "התזמון לא נמצא, כבוי או נשלח ממש עכשיו. אפשר list_report_schedules",
    };
  }

  return {
    success: true,
    schedule_id: data.id,
    channels: data.channels,
    message:
      "הדוח יישלח בריצה הבאה של שליחת הדוחות (עד כמה דקות), ויירשם בלוג השליחות.",
  };
}
