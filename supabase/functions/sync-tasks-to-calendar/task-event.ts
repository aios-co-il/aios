/** The Google Calendar event for a task: its due time for its length (30 minutes by default). */

export type SyncTask = {
  id: string;
  title: string;
  due_date: string;
  due_time: string;
  duration_minutes: number | null;
  google_calendar_event_id: string | null;
};

export function taskEvent(task: SyncTask) {
  // Parse time (format: HH:MM:SS)
  const startDateTime = new Date(`${task.due_date}T${task.due_time}`);
  const durationMs = (task.duration_minutes || 30) * 60 * 1000;
  const endDateTime = new Date(startDateTime.getTime() + durationMs);
  return {
    summary: task.title,
    description: "משימה ממערכת Marketing Captain",
    start: {
      dateTime: startDateTime.toISOString(),
      timeZone: "Asia/Jerusalem",
    },
    end: {
      dateTime: endDateTime.toISOString(),
      timeZone: "Asia/Jerusalem",
    },
  };
}
