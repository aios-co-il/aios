// Every notification one task is due, in order: assignment, high-priority
// reminder and its receipt, completion, overdue and its receipt, and the
// creator's own reminder.
import { taskOverdueNotifyAt, taskReminderAt } from "./schedule.ts";
import { claimAndSend } from "./send.ts";
import {
  markSilentAssignment,
  markSilentManagerMarkers,
} from "./silent-markers.ts";
import type {
  Marker,
  NotificationType,
  TaskRow,
  WorkerClient,
} from "./task-row.ts";
import { notificationScope } from "./task-scope.ts";

/** Sends one notification, records its result, and marks the row on send. */
async function sendStep(
  supabase: WorkerClient,
  task: TaskRow,
  results: Array<unknown>,
  marker: Marker,
  triggerType: NotificationType,
) {
  const result = await claimAndSend(supabase, task, marker, triggerType);
  results.push(result);
  if ("sent" in result && result.sent) {
    task[marker] = new Date().toISOString();
  }
}

/** The notifications this task is due now, sent in order. */
export async function processTask(supabase: WorkerClient, task: TaskRow) {
  const results: Array<unknown> = [];
  const oneMinuteAgo = Date.now() - 60 * 1000;
  const reminderAt = taskReminderAt(task);
  const { isSelfAssigned, shouldNotifyAssignee, isManagedAssignment } =
    await notificationScope(supabase, task);

  if (!shouldNotifyAssignee && !task.assignment_notification_sent_at) {
    await markSilentAssignment(supabase, task);
  }
  if (!isManagedAssignment) {
    await markSilentManagerMarkers(supabase, task);
  }

  if (
    shouldNotifyAssignee &&
    (task.campaigner_id || task.sales_person_id) &&
    task.status !== "done" &&
    !task.assignment_notification_sent_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "assignment_notification_sent_at",
      "task_assigned",
    );
  }

  if (
    isManagedAssignment &&
    task.campaigner_id &&
    task.status === "open" &&
    reminderAt !== null &&
    reminderAt.getTime() <= Date.now() &&
    !task.high_priority_reminder_sent_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "high_priority_reminder_sent_at",
      "task_high_priority_reminder",
    );
  }

  if (
    isManagedAssignment &&
    task.created_by &&
    task.high_priority_reminder_sent_at &&
    Date.parse(task.high_priority_reminder_sent_at) <= oneMinuteAgo &&
    !task.high_priority_creator_notified_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "high_priority_creator_notified_at",
      "task_high_priority_reminder_sent",
    );
  }

  if (
    isManagedAssignment &&
    task.created_by &&
    task.status === "done" &&
    !task.completion_creator_notified_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "completion_creator_notified_at",
      "task_completed",
    );
  }

  if (
    isManagedAssignment &&
    task.campaigner_id &&
    task.status !== "done" &&
    task.due_date &&
    !task.overdue_notified_at
  ) {
    const overdueAt = taskOverdueNotifyAt(task);
    if (overdueAt !== null && overdueAt.getTime() <= Date.now()) {
      await sendStep(
        supabase,
        task,
        results,
        "overdue_notified_at",
        "task_overdue",
      );
    }
  }

  if (
    isManagedAssignment &&
    task.created_by &&
    task.overdue_notified_at &&
    Date.parse(task.overdue_notified_at) <= oneMinuteAgo &&
    !task.overdue_creator_notified_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "overdue_creator_notified_at",
      "task_overdue_sent",
    );
  }

  if (
    isSelfAssigned &&
    task.status !== "done" &&
    task.self_reminder_at &&
    Date.parse(task.self_reminder_at) <= Date.now() &&
    !task.self_reminder_sent_at
  ) {
    await sendStep(
      supabase,
      task,
      results,
      "self_reminder_sent_at",
      "task_self_reminder",
    );
  }

  return results;
}
