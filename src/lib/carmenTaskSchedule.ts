import { describeCronHe } from "../../supabase/functions/_shared/cron-next.ts";
import type { AgentTaskSourceRow } from "./carmenTaskSources";

/** Format a stored task schedule time for the command center. */
export function fmt(iso: string | null | undefined) {
  if (!iso) {
    return null;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return d.toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Distinguish persisted recurring agent tasks from one-off tasks. */
export function isRecurringAgentTask(t: AgentTaskSourceRow): boolean {
  return ["recurring", "daily", "weekly"].includes(String(t.schedule_type));
}

/** Build the display label for the stored agent-task schedule. */
export function agentTaskScheduleLabel(t: AgentTaskSourceRow): string {
  const type = String(t.schedule_type || "once");
  if (type === "recurring") {
    if (t.cron_expression) {
      const label = describeCronHe(String(t.cron_expression));
      return t.next_run ? label : `${label} · לא תוזמנה`;
    }
    return "חוזרת · ללא תזמון";
  }
  if (type === "daily") {
    return "כל 24 שעות";
  }
  if (type === "weekly") {
    return "כל 7 ימים";
  }
  if (t.scheduled_at) {
    return `פעם אחת · ${fmt(t.scheduled_at)}`;
  }
  return "ידנית";
}
