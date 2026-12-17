import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { RecurringSchedule } from "./recurring-schedule.ts";

const TITLE_PREFIX_RE =
  /^(תזכורת\s+יומית\s*[:：-]?\s*|daily\s+reminder\s*[:：-]?\s*|בדיקה\s+יומית\s*[:：-]?\s*|daily\s+)?/i;

/** Comparable key for agent_tasks.title when deduping recurring schedules. */
export function normalizeAgentTaskTitle(title: string): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(TITLE_PREFIX_RE, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type EnabledAgentTaskRow = {
  id: string;
  title: string;
  status: string;
  schedule_type: string;
  scheduled_at: string | null;
  next_run: string | null;
  cron_expression: string | null;
};

/**
 * Finds an enabled recurring task with the same tenant, cron and normalized title.
 * Tenant id must already be trusted (tool context / service), never from raw client input alone.
 */
export async function findEnabledRecurringDuplicate(
  supabase: DbClient,
  tenantId: string,
  cronExpression: string | null,
  normalizedTitle: string,
): Promise<EnabledAgentTaskRow | null> {
  if (!cronExpression || !normalizedTitle) {
    return null;
  }
  const { data, error } = await supabase
    .from("agent_tasks")
    .select(
      "id, title, status, schedule_type, scheduled_at, next_run, cron_expression",
    )
    .eq("tenant_id", tenantId)
    .eq("enabled", true)
    .eq("schedule_type", "recurring")
    .eq("cron_expression", cronExpression);
  if (error) {
    throw error;
  }
  const rows = Array.isArray(data) ? data : data != null ? [data] : [];
  for (const row of rows) {
    if (normalizeAgentTaskTitle(String(row.title ?? "")) === normalizedTitle) {
      return row as EnabledAgentTaskRow;
    }
  }
  return null;
}

export function scheduledIsraelLabel(firstRun: string | null): string | null {
  return firstRun
    ? new Date(firstRun).toLocaleString("he-IL", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jerusalem",
      })
    : null;
}

/** App-level dedupe and scheduled-run guard before inserting agent_tasks. */
export async function guardRecurringAgentTaskCreate(
  context: ToolExecutionContext,
  supabase: DbClient,
  tenantId: string,
  titleStr: string,
  cronExpression: string | null,
  recurring: RecurringSchedule | null,
) {
  const duplicate = await findEnabledRecurringDuplicate(
    supabase,
    tenantId,
    cronExpression,
    normalizeAgentTaskTitle(titleStr),
  );
  if (duplicate) {
    const onScheduledRun =
      context.surface === "task" && context.runningAgentTaskId;
    const note = onScheduledRun
      ? "המשימה המתוזמנת כבר קיימת — בוצעה ההרצה הנוכחית בלבד, בלי ליצור עותק חוזר."
      : "מצאתי משימה מתוזמנת פעילה עם אותו תזמון וכותרת — לא נוצרה כפילות.";
    return existingTaskToolResult(duplicate, note);
  }
  if (context.surface === "task" && context.runningAgentTaskId && recurring) {
    throw new Error(
      "בזמן הרצת משימה מתוזמנת אסור ליצור משימת agent חוזרת נוספת. בצעי את תוכן המשימה הנוכחית בלבד.",
    );
  }
  return null;
}

export function existingTaskToolResult(row: EnabledAgentTaskRow, note: string) {
  const firstRun = row.next_run ?? row.scheduled_at;
  const scheduledIl = scheduledIsraelLabel(firstRun);
  return {
    agent_task_id: row.id,
    title: row.title,
    status: row.status,
    schedule_type: row.schedule_type,
    scheduled_at_utc: firstRun,
    scheduled_at_israel: scheduledIl,
    reminder_phone: null,
    deduped: true,
    note,
  };
}
