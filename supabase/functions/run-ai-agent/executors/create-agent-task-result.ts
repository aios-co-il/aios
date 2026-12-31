import type { Tables } from "../../_shared/database.types.ts";

export type AgentTaskSummary = Pick<
  Tables<"agent_tasks">,
  "id" | "title" | "status" | "schedule_type" | "scheduled_at" | "next_run"
>;

export type CreateAgentTaskResult = {
  agent_task_id: string;
  title: string;
  status: string;
  schedule_type: string | null;
  scheduled_at_utc: string | null;
  scheduled_at_israel: string | null;
  reminder_phone: string | null;
  /** True when an existing enabled task was returned instead of inserting. */
  deduped: boolean;
  note: string;
};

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

/** What create_agent_task tells the model about the task it created or found. */
export function createAgentTaskResult(
  row: AgentTaskSummary,
  reminderPhone: string | null,
  deduped: boolean,
  deliveryNote = "",
): CreateAgentTaskResult {
  const firstRun = row.next_run ?? row.scheduled_at;
  const scheduledIl = scheduledIsraelLabel(firstRun);
  const scheduledNote =
    (scheduledIl
      ? `המשימה תוזמנה ל-${scheduledIl} (שעון ישראל). השיבי למשתמש את הזמן בשעון ישראל בלבד.`
      : "נשמר ללא תזמון.") + deliveryNote;
  return {
    agent_task_id: row.id,
    title: row.title,
    status: row.status,
    schedule_type: row.schedule_type,
    scheduled_at_utc: firstRun,
    scheduled_at_israel: scheduledIl,
    reminder_phone: reminderPhone,
    deduped,
    note: deduped
      ? `כבר קיימת משימה חוזרת פעילה זהה (אותו סוכן, מבקש, תזמון, יעד וכותרת) — לא נוצרה כפילות. ${scheduledNote}`
      : scheduledNote,
  };
}
