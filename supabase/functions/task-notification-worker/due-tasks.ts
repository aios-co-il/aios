// The cron sweep's reads: every task with a notification that may be due,
// across tenants (the worker serves them all), each task once.
import { TASK_COLUMNS, type TaskRow, type WorkerClient } from "./task-row.ts";

/** Tasks that may owe a notification now, deduplicated by id. */
export async function dueTasks(
  supabase: WorkerClient,
): Promise<Array<TaskRow>> {
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const answers = await Promise.all([
    // Assignments.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .or("campaigner_id.not.is.null,sales_person_id.not.is.null")
      .neq("status", "done")
      .is("assignment_notification_sent_at", null)
      .limit(25),
    // High-priority reminders.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("campaigner_id", "is", null)
      .eq("status", "open")
      .is("high_priority_reminder_sent_at", null)
      .limit(100),
    // Reminder receipts to the creator.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("created_by", "is", null)
      .lte("high_priority_reminder_sent_at", oneMinuteAgo)
      .is("high_priority_creator_notified_at", null)
      .limit(25),
    // Overdue receipts to the creator.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("created_by", "is", null)
      .lte("overdue_notified_at", oneMinuteAgo)
      .is("overdue_creator_notified_at", null)
      .limit(25),
    // Completions.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("created_by", "is", null)
      .eq("status", "done")
      .is("completion_creator_notified_at", null)
      .limit(25),
    // Self reminders.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("self_reminder_at", "is", null)
      .lte("self_reminder_at", new Date().toISOString())
      .neq("status", "done")
      .is("self_reminder_sent_at", null)
      .limit(25),
    // Overdue tasks.
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .not("campaigner_id", "is", null)
      .not("due_date", "is", null)
      .lt("due_date", new Date().toISOString().slice(0, 10))
      .neq("status", "done")
      .is("overdue_notified_at", null)
      .limit(25),
  ]);

  const queryErrors = answers.map((answer) => answer.error).filter(Boolean);
  if (queryErrors.length) {
    throw queryErrors[0];
  }

  const unique = new Map<string, TaskRow>();
  for (const task of answers.flatMap(
    (answer) => answer.data || [],
  ) as Array<TaskRow>) {
    unique.set(task.id, task);
  }
  return [...unique.values()];
}
