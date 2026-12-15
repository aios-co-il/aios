import { format } from "date-fns";

import type { TablesInsert } from "@/integrations/supabase/types";

import {
  computeFirstOccurrenceDate,
  type RecurrenceFrequency,
} from "@/lib/taskRecurrence";

/** What the board's add-task forms send. */
export interface NewBoardTask {
  title: string;
  date: Date | null;
  time?: string;
  clientId?: string | null;
  campaignerId?: string | null;
  selfReminderAt?: string | null;
  targetDate?: string | null;
  recurrenceFrequency?: "daily" | "weekly" | "monthly" | null;
  recurrenceWeekday?: number | null;
  recurrenceMonthday?: number | null;
  collaboratorIds?: Array<string>;
}

/** Who creates the task, and for whom by default. */
export interface TaskInsertContext {
  tenantId: string;
  agencyId: string;
  boardUserId: string | null;
  impersonatedBy: string | null;
  assignedCampaignerId: string | null;
  assignedSalesPersonId: string | null;
}

/** Builds the `tasks` row for a new board task. */
export function buildTaskInsert(
  task: NewBoardTask,
  context: TaskInsertContext,
  validDate: Date | null,
) {
  const { assignedCampaignerId } = context;
  const insertData: TablesInsert<"tasks"> = {
    title: task.title,
    status: "open",
    priority: 5,
    tenant_id: context.tenantId,
    agency_id: context.agencyId,
    created_by: context.boardUserId,
    ...(context.impersonatedBy
      ? { impersonated_by: context.impersonatedBy }
      : {}),
    campaigner_id: assignedCampaignerId,
    sales_person_id: assignedCampaignerId
      ? null
      : context.assignedSalesPersonId,
    client_id: task.clientId ?? null,
  };
  const { recurrenceFrequency, recurrenceWeekday, recurrenceMonthday } = task;
  // Only send recurrence columns when configured — avoids insert failures
  // before the recurring-tasks migration has been applied.
  if (recurrenceFrequency) {
    insertData.recurrence_frequency = recurrenceFrequency;
    insertData.recurrence_interval = 1;
    insertData.recurrence_weekday =
      recurrenceFrequency === "weekly" ? (recurrenceWeekday ?? null) : null;
    insertData.recurrence_monthday =
      recurrenceFrequency === "monthly" ? (recurrenceMonthday ?? null) : null;
  }
  if (task.selfReminderAt) {
    insertData.self_reminder_at = task.selfReminderAt;
  }
  if (task.targetDate) {
    insertData.target_date = task.targetDate;
  }
  let taskDueDate = validDate;
  if (!taskDueDate && recurrenceFrequency) {
    taskDueDate = computeFirstOccurrenceDate({
      frequency: recurrenceFrequency as RecurrenceFrequency,
      weekday: recurrenceWeekday,
      monthday: recurrenceMonthday,
    });
  }
  // Note: time without date is not saved to prevent orphaned times
  if (taskDueDate) {
    insertData.due_date = format(taskDueDate, "yyyy-MM-dd");
    if (task.time) {
      insertData.due_time = task.time + ":00";
    }
  }
  return insertData;
}
