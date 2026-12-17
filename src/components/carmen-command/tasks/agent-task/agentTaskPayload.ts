import type { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import type { StoredAgentTask as QueriedTask } from "./storedAgentTask";

export type AgentTaskPayload = TablesUpdate<"agent_tasks"> &
  Pick<TablesInsert<"agent_tasks">, "title" | "agent_id">;

import { DEFAULT_TASK_TIMEZONE } from "../../../../../supabase/functions/_shared/agent-task-schedule.ts";
import { MODES, type When } from "./agentTaskFields";

/** The editor's fields as the save reads them. */
export type AgentTaskForm = {
  title: string;
  prompt: string;
  when: When;
  at: string;
  agentId: string;
  customEngine: boolean;
  engine: string;
  mode: string;
  enabled: boolean;
};

/** The stored `agent_tasks` row being edited (null for a new task). */
export type StoredAgentTask = Partial<QueriedTask> | null | undefined;

/**
 * Checks the form, throwing the message the editor shows for the first
 * missing or invalid field.
 */
export function assertTaskForm(
  tenantId: string | null,
  form: AgentTaskForm,
  cronOk: boolean,
): asserts tenantId is string {
  if (!tenantId) {
    throw new Error("אין ארגון פעיל");
  }
  if (!form.title.trim()) {
    throw new Error("חסרה כותרת");
  }
  if (!form.agentId) {
    throw new Error("בחרו מי מבצע את המשימה");
  }
  if (form.when === "recurring" && !cronOk) {
    throw new Error("תזמון לא תקין (או מהיר מדי)");
  }
  if (form.when === "at" && !form.at) {
    throw new Error("בחרו מועד");
  }
}

/**
 * The columns one save writes. A recurring task is always scheduled from now;
 * a one-off is re-queued only when it is new or its time changed, so editing
 * a finished task never resends it.
 */
export function buildAgentTaskPayload({
  form,
  task,
  isNew,
  cron,
  nextRun,
}: {
  form: AgentTaskForm;
  task: StoredAgentTask;
  isNew: boolean;
  cron: string | null;
  nextRun: string | null;
}): AgentTaskPayload {
  const { title, prompt, when, at, agentId, customEngine, engine, mode } = form;
  const { enabled } = form;
  const payload: AgentTaskPayload = {
    title: title.trim(),
    description: prompt.trim() || null,
    agent_id: agentId,
    engine_model: customEngine && engine ? engine : null,
    // Keep internal modes (e.g. "background") that the picker doesn't show.
    task_mode:
      mode !== "none"
        ? mode
        : task?.task_mode && !MODES.some((m) => m.value === task.task_mode)
          ? task.task_mode
          : null,
    enabled,
    timezone: DEFAULT_TASK_TIMEZONE,
  };
  if (when === "recurring") {
    Object.assign(payload, {
      schedule_type: "recurring",
      cron_expression: cron,
      // Re-enabling or editing always schedules from now: nothing old is replayed.
      next_run: enabled ? nextRun : null,
      scheduled_at: null,
      status: task?.status === "running" ? "running" : "pending",
    });
    return payload;
  }
  Object.assign(payload, {
    schedule_type: "once",
    cron_expression: null,
    next_run: null,
    // "now" runs immediately from the UI; scheduled_at stays empty so
    // the dispatcher doesn't fire it a second time.
    scheduled_at: when === "at" ? new Date(at).toISOString() : null,
  });
  // Only a new task or a newly scheduled time starts a fresh run. Editing
  // the title or prompt of a finished task must not re-queue it (that
  // could resend an old WhatsApp reminder).
  // The picker has minute precision, so compare whole minutes.
  const rescheduled =
    when === "at" &&
    (task?.schedule_type !== "once" ||
      !task?.scheduled_at ||
      minute(task.scheduled_at) !== minute(at));
  if (isNew || (rescheduled && task?.status !== "running")) {
    Object.assign(payload, { status: "pending", last_run: null });
  }
  return payload;
}

/** A time as whole minutes since the epoch (the picker has minute precision). */
function minute(v: string) {
  return Math.floor(new Date(v).getTime() / 60000);
}
