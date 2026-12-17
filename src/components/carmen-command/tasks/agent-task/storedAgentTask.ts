import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  scheduleFromCron,
  type RecurringSchedule,
} from "@/lib/taskSchedulePresets";
import { MODES, toLocalInput } from "./agentTaskFields";

import type { Json, Tables } from "@/integrations/supabase/types";

/** What a run left in agent_tasks.result (shown as text). */
type TaskRunResult = {
  final_output?: Json;
  last_output?: Json;
  last_error?: Json;
  error?: Json;
  notify?: Json;
  reminder_delivery?: Json;
};

export type StoredAgentTask = Omit<Tables<"agent_tasks">, "result"> & {
  result: TaskRunResult | null;
};

/** Reads one stored agent task by id (RLS decides what the user sees). */
export function useStoredAgentTask(taskId: string | null) {
  return useQuery({
    queryKey: ["carmen-agent-task", taskId],
    enabled: !!taskId,
    queryFn: async () => {
      const full = await supabase
        .from("agent_tasks")
        .select("*")
        .eq("id", taskId ?? "")
        .maybeSingle();
      if (full.error) {
        throw full.error;
      }
      return full.data
        ? { ...full.data, result: readTaskRunResult(full.data.result) }
        : null;
    },
  });
}

export type TaskStart =
  | { when: "recurring"; rec: RecurringSchedule }
  | { when: "at"; at: string }
  | { when: "now" };

const DEFAULT_CRON: Record<string, string> = {
  daily: "0 9 * * *",
  weekly: "0 9 * * 0",
};

/** When a stored task runs, as the editor's schedule fields. */
export function taskStart(task: StoredAgentTask): TaskStart {
  const type = String(task.schedule_type ?? "once");
  if (["recurring", "daily", "weekly"].includes(type)) {
    return {
      when: "recurring",
      rec: scheduleFromCron(task.cron_expression || DEFAULT_CRON[type] || null),
    };
  }
  if (task.scheduled_at) {
    return { when: "at", at: toLocalInput(task.scheduled_at) };
  }
  return { when: "now" };
}

/** The stored task's mode, or "none" when it is not one the editor knows. */
export function taskMode(task: StoredAgentTask): string {
  return task.task_mode && MODES.some((m) => m.value === task.task_mode)
    ? task.task_mode
    : "none";
}

/** Narrow the stored JSON boundary before exposing the run fields this editor reads. */
function readTaskRunResult(value: Json): TaskRunResult | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return {
    final_output: value.final_output,
    last_output: value.last_output,
    last_error: value.last_error,
    error: value.error,
    notify: value.notify,
    reminder_delivery: value.reminder_delivery,
  };
}
