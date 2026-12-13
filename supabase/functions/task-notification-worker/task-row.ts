// The task row the worker reads, the notification types it sends, and the
// marker columns that record each one.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The worker's service-role client. */
export type WorkerClient = SupabaseClient;

export type NotificationType =
  | "task_assigned"
  | "task_high_priority_reminder"
  | "task_high_priority_reminder_sent"
  | "task_completed"
  | "task_self_reminder"
  | "task_overdue"
  | "task_overdue_sent";

export type TaskRow = {
  id: string;
  tenant_id: string;
  title: string;
  status: string;
  priority: number;
  created_at: string;
  due_date: string | null;
  due_time: string | null;
  created_by: string | null;
  campaigner_id: string | null;
  sales_person_id: string | null;
  self_reminder_at: string | null;
  self_reminder_sent_at: string | null;
  assignment_notification_sent_at: string | null;
  high_priority_reminder_sent_at: string | null;
  high_priority_creator_notified_at: string | null;
  completion_creator_notified_at: string | null;
  overdue_notified_at: string | null;
  overdue_creator_notified_at: string | null;
  recurrence_frequency: string | null;
  recurrence_previous_task_id: string | null;
};

/** The column that records one notification as claimed or sent. */
export type Marker = keyof Pick<
  TaskRow,
  | "assignment_notification_sent_at"
  | "high_priority_reminder_sent_at"
  | "high_priority_creator_notified_at"
  | "completion_creator_notified_at"
  | "self_reminder_sent_at"
  | "overdue_notified_at"
  | "overdue_creator_notified_at"
>;

export const TASK_COLUMNS =
  "id,tenant_id,title,status,priority,created_at,due_date,due_time,created_by,campaigner_id,sales_person_id,self_reminder_at,self_reminder_sent_at,assignment_notification_sent_at,high_priority_reminder_sent_at,high_priority_creator_notified_at,completion_creator_notified_at,overdue_notified_at,overdue_creator_notified_at,recurrence_frequency,recurrence_previous_task_id";
