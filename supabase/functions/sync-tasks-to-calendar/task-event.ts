/** The Google Calendar event for a task: its due time for its length (30 minutes by default). */

export type SyncTask = {
  id: string;
  title: string;
  due_date: string;
  due_time: string;
  duration_minutes: number | null;
  google_calendar_event_id: string | null;
};

/**
 * Naive wall-clock + timeZone (not toISOString/'Z'): the edge runtime runs in
 * UTC, so a parsed "09:30" became 09:30Z and the event landed 2-3 hours late
 * in Israel. Same as create-task-calendar-event.
 */
export function taskEvent(task: SyncTask) {
  // due_time is HH:MM:SS from a Postgres time column
  const startNaive = `${task.due_date}T${task.due_time}`;
  const durationMs = (task.duration_minutes || 30) * 60 * 1000;
  const endNaive = new Date(Date.parse(`${startNaive}Z`) + durationMs)
    .toISOString()
    .slice(0, 19);
  return {
    summary: task.title,
    description: "משימה ממערכת Marketing Captain",
    start: { dateTime: startNaive, timeZone: "Asia/Jerusalem" },
    end: { dateTime: endNaive, timeZone: "Asia/Jerusalem" },
  };
}
