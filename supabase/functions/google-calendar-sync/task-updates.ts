/** Applies changed Google events to the AIOS tasks linked to them. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { calendarEventCancelledTaskUpdates } from "../_shared/calendar-task-sync.ts";
import type { CalendarEvent } from "./event-pages.ts";
import { toJerusalemDateTime } from "./jerusalem-time.ts";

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

/**
 * For each event linked to a task (tasks.google_calendar_event_id): a
 * cancelled event completes the task; a timed one moves it. All-day events
 * are skipped, since tasks are timed.
 */
export async function applyEventsToTasks(
  serviceClient: SupabaseClient,
  events: Array<CalendarEvent>,
): Promise<TaskChanges> {
  const changes: TaskChanges = { updated: 0, completed: 0 };
  for (const ev of events) {
    if (!ev.id) {
      continue;
    }
    const { data: task } = await serviceClient
      .from("tasks")
      .select("id, title, due_date, due_time, duration_minutes")
      .eq("google_calendar_event_id", ev.id)
      .maybeSingle();
    if (!task) {
      continue;
    }
    if (ev.status === "cancelled") {
      await serviceClient
        .from("tasks")
        .update(calendarEventCancelledTaskUpdates())
        .eq("id", task.id);
      changes.completed++;
      continue;
    }
    const startIso = ev.start?.dateTime;
    if (!startIso) {
      continue;
    }
    const updates = timedTaskUpdates(ev, startIso, task.title);
    await serviceClient.from("tasks").update(updates).eq("id", task.id);
    changes.updated++;
  }
  return changes;
}
