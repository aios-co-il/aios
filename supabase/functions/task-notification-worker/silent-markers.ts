// Markers consumed without a send: self or unknown-giver assignments, and the
// manager-only reminders and receipts of tasks peers created.
import type { TaskRow, WorkerClient } from "./task-row.ts";

/**
 * Self assignments and rows without a known giver are silent. Mark only the
 * assignment notification as handled; peer assignments must reach the assignee.
 */
export async function markSilentAssignment(
  supabase: WorkerClient,
  task: TaskRow,
) {
  const handledAt = new Date().toISOString();
  const { error } = await supabase
    .from("tasks")
    .update({ assignment_notification_sent_at: handledAt })
    .eq("id", task.id)
    .is("assignment_notification_sent_at", null);
  if (error) {
    throw error;
  }
  task.assignment_notification_sent_at = handledAt;
}

/**
 * Manager-only reminder/receipt markers must also be consumed for tasks
 * created by peers, otherwise the minute cron would re-evaluate them forever.
 */
export async function markSilentManagerMarkers(
  supabase: WorkerClient,
  task: TaskRow,
) {
  const handledAt = new Date().toISOString();
  const silentMarkers: Record<string, string> = {};
  if (!task.high_priority_reminder_sent_at) {
    silentMarkers.high_priority_reminder_sent_at = handledAt;
  }
  if (!task.high_priority_creator_notified_at) {
    silentMarkers.high_priority_creator_notified_at = handledAt;
  }
  if (!task.overdue_notified_at) {
    silentMarkers.overdue_notified_at = handledAt;
  }
  if (!task.overdue_creator_notified_at) {
    silentMarkers.overdue_creator_notified_at = handledAt;
  }
  if (task.status === "done" && !task.completion_creator_notified_at) {
    silentMarkers.completion_creator_notified_at = handledAt;
  }
  if (Object.keys(silentMarkers).length > 0) {
    const { error } = await supabase
      .from("tasks")
      .update(silentMarkers)
      .eq("id", task.id);
    if (error) {
      throw error;
    }
    Object.assign(task, silentMarkers);
  }
}
