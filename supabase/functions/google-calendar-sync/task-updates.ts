/** Applies changed Google events to the AIOS tasks linked to them. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { calendarEventCancelledTaskUpdates } from "../_shared/calendar-task-sync.ts";
import type { CalendarEvent } from "./event-pages.ts";
import { toJerusalemDateTime } from "./jerusalem-time.ts";
import { type LinkedTask, linkedTasks } from "./linked-tasks.ts";

/** How many linked tasks were moved or renamed, and how many completed. */
export type TaskChanges = { updated: number; completed: number };

/** The task fields a timed event sets: date, time, length and title. */
function timedTaskUpdates(
  ev: CalendarEvent,
  startIso: string,
  title: string | null,
): Record<string, unknown> {
  const start = toJerusalemDateTime(startIso);
  const updates: Record<string, unknown> = {
    due_date: start.date,
    due_time: start.time,
  };
  const endIso = ev.end?.dateTime;
  if (endIso) {
    const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
    updates.duration_minutes = Math.max(5, Math.round(ms / 60000));
  }
  if (typeof ev.summary === "string" && ev.summary && ev.summary !== title) {
    updates.title = ev.summary;
  }
  return updates;
}

/** Whether the task already has every value in `updates`. */
function isUpToDate(
  task: LinkedTask,
  updates: Record<string, unknown>,
): boolean {
  const current: Record<string, unknown> = task;
  return Object.entries(updates).every(
    ([key, value]) => current[key] === value,
  );
}

/** Writes one linked task; a refused write is logged and false. */
async function updateTask(
  serviceClient: SupabaseClient,
  task: LinkedTask,
  updates: Record<string, unknown>,
): Promise<boolean> {
  const { error } = await serviceClient
    .from("tasks")
    .update(updates)
    .eq("tenant_id", task.tenant_id)
    .eq("id", task.id);
  if (error) {
    console.error(`calendar sync: task ${task.id} not updated:`, error.message);
  }
  return !error;
}

/**
 * For each event linked to a task of the user's orgs
 * (tasks.google_calendar_event_id): a cancelled event completes the task; a
 * timed one moves it. All-day events are skipped, since tasks are timed, and
 * so are tasks that already match their event.
 */
export async function applyEventsToTasks(
  serviceClient: SupabaseClient,
  userId: string,
  events: Array<CalendarEvent>,
): Promise<TaskChanges> {
  const changes: TaskChanges = { updated: 0, completed: 0 };
  // An event listed twice counts once, in its last state.
  const byId = new Map<string, CalendarEvent>();
  for (const ev of events) {
    if (ev.id) {
      byId.set(ev.id, ev);
    }
  }
  const tasks = await linkedTasks(serviceClient, userId, [...byId.keys()]);

  for (const task of tasks) {
    const ev = byId.get(task.google_calendar_event_id);
    if (ev?.status === "cancelled") {
      const updates = calendarEventCancelledTaskUpdates();
      if (await updateTask(serviceClient, task, updates)) {
        changes.completed++;
      }
      continue;
    }
    const startIso = ev?.start?.dateTime;
    if (!ev || !startIso) {
      continue;
    }
    const updates = timedTaskUpdates(ev, startIso, task.title);
    if (isUpToDate(task, updates)) {
      continue;
    }
    if (await updateTask(serviceClient, task, updates)) {
      changes.updated++;
    }
  }
  return changes;
}
