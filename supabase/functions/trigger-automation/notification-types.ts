export const TASK_NOTIFICATION_TYPES = new Set([
  "task_assigned",
  "task_high_priority_reminder",
  "task_high_priority_reminder_sent",
  "task_completed",
  "task_self_reminder",
  "task_overdue",
  "task_overdue_sent",
  "task_collaborator_added",
  "task_update_added",
]);

export const CLIENT_FOLLOW_UP_NOTIFICATION_TYPES = new Set([
  "client_follow_up_reminder",
  "client_follow_up_reminder_manager",
]);
