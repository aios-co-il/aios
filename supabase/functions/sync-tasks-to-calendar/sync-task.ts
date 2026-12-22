/** Puts one task on the caller's primary calendar: update its event, re-create it when Google lost it, or create one. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { type SyncTask, taskEvent } from "./task-event.ts";

export type SyncResults = {
  synced: number;
  updated: number;
  failed: number;
  errors: Array<string>;
};

const EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

function sendEvent(
  accessToken: string,
  method: "PUT" | "POST",
  url: string,
  event: unknown,
): Promise<Response> {
  return fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });
}

/** Saves the new event's id on the task, through the caller's own client (RLS applies). */
async function saveEventId(
  supabaseClient: SupabaseClient,
  taskId: string,
  eventId: unknown,
): Promise<void> {
  await supabaseClient
    .from("tasks")
    .update({ google_calendar_event_id: eventId })
    .eq("id", taskId);
}

export async function syncTask(
  supabaseClient: SupabaseClient,
  accessToken: string,
  task: SyncTask,
  results: SyncResults,
): Promise<void> {
  const event = taskEvent(task);
  // A task with an event id updates that event; otherwise a new one is created.
  const isUpdate = Boolean(task.google_calendar_event_id);
  const calendarResponse = isUpdate
    ? await sendEvent(
        accessToken,
        "PUT",
        `${EVENTS_URL}/${task.google_calendar_event_id}`,
        event,
      )
    : await sendEvent(accessToken, "POST", EVENTS_URL, event);

  if (calendarResponse.ok) {
    const responseData = await calendarResponse.json();
    if (!isUpdate && responseData.id) {
      await saveEventId(supabaseClient, task.id, responseData.id);
      results.synced++;
    } else {
      results.updated++;
    }
    return;
  }

  const errorData = await calendarResponse.json();
  // Google no longer has the event (404): create it again.
  if (calendarResponse.status === 404 && task.google_calendar_event_id) {
    const createResponse = await sendEvent(
      accessToken,
      "POST",
      EVENTS_URL,
      event,
    );
    if (createResponse.ok) {
      const createData = await createResponse.json();
      await saveEventId(supabaseClient, task.id, createData.id);
      results.synced++;
    } else {
      results.failed++;
      results.errors.push(`${task.title}: Failed to re-create event`);
    }
    return;
  }
  results.failed++;
  results.errors.push(
    `${task.title}: ${errorData.error?.message || "Unknown error"}`,
  );
  console.error(`Failed to sync task ${task.title}:`, errorData);
}
