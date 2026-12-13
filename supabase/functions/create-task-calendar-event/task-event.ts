// The Google Calendar event for a task, and the call that creates it.

/** The tasks columns the event is built from. */
export type EventTask = {
  title: string;
  notes: string | null;
  due_date: string;
  due_time: string;
  duration_minutes: number | null;
  client_id: string | null;
};

/**
 * The event at the task's due time for its length (30 minutes by default).
 * due_time is HH:MM:SS from a Postgres time column. Naive wall-clock + timeZone
 * (not toISOString/'Z'), otherwise Israel wall times are treated as UTC and
 * events land 3 hours late.
 */
export function taskEvent(task: EventTask) {
  const startNaive = `${task.due_date}T${task.due_time}`;
  const durationMs = (task.duration_minutes ?? 30) * 60 * 1000;
  const endNaive = new Date(Date.parse(`${startNaive}Z`) + durationMs)
    .toISOString()
    .slice(0, 19);

  // Build description: include client link if present
  let description = task.notes ?? "";
  if (task.client_id) {
    description = description
      ? `${description}\n\nלקוח: ${task.client_id}`
      : `לקוח: ${task.client_id}`;
  }
  if (!description) {
    description = "משימה ממערכת Marketing Captain";
  }

  return {
    summary: task.title,
    description,
    start: { dateTime: startNaive, timeZone: "Asia/Jerusalem" },
    end: { dateTime: endNaive, timeZone: "Asia/Jerusalem" },
  };
}

/** Posts the event to the user's primary calendar. */
export async function createCalendarEvent(
  accessToken: string,
  event: ReturnType<typeof taskEvent>,
): Promise<Response> {
  return await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    },
  );
}
