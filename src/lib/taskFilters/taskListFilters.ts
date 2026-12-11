import {
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
  subYears,
} from "date-fns";
import { type TaskPeriodFilter, type TaskRelatedKind } from "./taskFilterState";

/** Period window: tasks created in the selected range. */
export function resolveTaskPeriodStart(
  period: TaskPeriodFilter,
  now = new Date(),
): Date | undefined {
  const today = startOfDay(now);
  if (period === "all") {
    return undefined;
  }
  if (period === "week") {
    return startOfWeek(today, { weekStartsOn: 0 });
  }
  if (period === "month") {
    return startOfMonth(today);
  }
  if (period === "quarter") {
    return subMonths(today, 3);
  }
  return subYears(today, 1);
}

/** Whether the task was created inside the selected period. */
export function taskMatchesActivityPeriod<
  T extends { created_at?: string | null },
>(task: T, since?: Date): boolean {
  if (!since) {
    return true;
  }
  if (!task.created_at) {
    return false;
  }
  const parsed = new Date(task.created_at);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return parsed >= since;
}

/** Tasks linked to the chosen client or lead, or to none. */
export function filterTasksByRelatedEntity<
  T extends { client_id?: string | null; lead_id?: string | null },
>(tasks: Array<T>, relatedKind: TaskRelatedKind, relatedId?: string): Array<T> {
  if (relatedKind === "all") {
    return tasks;
  }
  if (relatedKind === "none") {
    return tasks.filter((task) => !task.client_id && !task.lead_id);
  }
  if (!relatedId) {
    return tasks;
  }
  if (relatedKind === "lead") {
    return tasks.filter((task) => task.lead_id === relatedId);
  }
  return tasks.filter((task) => task.client_id === relatedId);
}
