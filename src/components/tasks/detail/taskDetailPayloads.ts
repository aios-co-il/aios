import { format } from "date-fns";

import {
  computeFirstOccurrenceDate,
  formatLocalDate,
  type RecurrenceFrequency,
} from "@/lib/taskRecurrence";

import type { TaskRecurrenceValue } from "../TaskRecurrenceFields";
import { isUsableDate } from "./taskDetailModel";
import type { TaskDetailForm } from "./useTaskDetailForm";

/** The form's dates as stored: `yyyy-MM-dd` and `HH:mm:ss`, or null. */
export function formDates(
  form: Pick<
    TaskDetailForm,
    "dueDate" | "targetDate" | "recurrence" | "dueTime"
  >,
) {
  const effectiveDueTime = form.recurrence.frequency
    ? form.recurrence.time || form.dueTime
    : form.dueTime;
  return {
    nextDueDate: isUsableDate(form.dueDate)
      ? format(form.dueDate, "yyyy-MM-dd")
      : null,
    nextTargetDate: isUsableDate(form.targetDate)
      ? format(form.targetDate, "yyyy-MM-dd")
      : null,
    nextDueTime: effectiveDueTime ? effectiveDueTime + ":00" : null,
  };
}

/**
 * The `tasks` update the save button sends. A task that becomes recurring
 * moves to its first occurrence; one that stops recurring clears the rule.
 */
export function buildTaskSavePayload(
  form: TaskDetailForm,
  wasRecurring: boolean,
  userCampaignerId: string | null | undefined,
): Record<string, unknown> {
  const { nextDueDate, nextTargetDate, nextDueTime } = formDates(form);
  const { recurrence, assignedCampaignerId } = form;
  const updatePayload: Record<string, unknown> = {
    title: form.title,
    notes: form.notes,
    priority: form.priority,
    status: form.status,
    due_date: nextDueDate,
    due_time: nextDueTime,
    target_date: nextTargetDate,
    duration_minutes: form.durationMinutes,
    client_id: form.clientId || null,
    lead_id: form.leadId || null,
    campaigner_id: assignedCampaignerId || null,
    self_reminder_at:
      assignedCampaignerId === userCampaignerId &&
      form.selfReminderEnabled &&
      form.selfReminderAt
        ? new Date(form.selfReminderAt).toISOString()
        : null,
    attachments: form.attachments,
  };
  if (recurrence.frequency) {
    updatePayload.recurrence_frequency = recurrence.frequency;
    updatePayload.recurrence_interval = 1;
    updatePayload.recurrence_weekday =
      recurrence.frequency === "weekly" ? recurrence.weekday : null;
    updatePayload.recurrence_monthday =
      recurrence.frequency === "monthly" ? recurrence.monthday : null;
    if (!wasRecurring) {
      updatePayload.due_date = firstOccurrence(
        recurrence.frequency,
        recurrence,
        form.dueDate,
      );
    }
  } else if (wasRecurring) {
    updatePayload.recurrence_frequency = null;
    updatePayload.recurrence_interval = 1;
    updatePayload.recurrence_weekday = null;
    updatePayload.recurrence_monthday = null;
  }
  return updatePayload;
}

/** The `tasks` update for a recurrence change, saved as soon as it is picked. */
export function buildRecurrencePayload(
  next: TaskRecurrenceValue,
  wasRecurring: boolean,
  dueTime: string | null,
  dueDate: Date | undefined,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    recurrence_interval: 1,
  };
  if (next.frequency) {
    payload.recurrence_frequency = next.frequency;
    payload.recurrence_weekday =
      next.frequency === "weekly" ? next.weekday : null;
    payload.recurrence_monthday =
      next.frequency === "monthly" ? next.monthday : null;
    const effectiveTime = next.time || dueTime;
    if (effectiveTime) {
      payload.due_time = `${effectiveTime}:00`;
    }
    if (!wasRecurring) {
      payload.due_date = firstOccurrence(next.frequency, next, dueDate);
    }
  } else {
    payload.recurrence_frequency = null;
    payload.recurrence_weekday = null;
    payload.recurrence_monthday = null;
  }
  return payload;
}

/** The first date of a new recurrence, preferring the chosen due date. */
export function firstOccurrenceDate(
  frequency: RecurrenceFrequency,
  next: TaskRecurrenceValue,
  dueDate: Date | undefined,
): Date {
  return computeFirstOccurrenceDate({
    frequency,
    weekday: next.weekday,
    monthday: next.monthday,
    preferredDate: isUsableDate(dueDate) ? dueDate : null,
  });
}

/** The first occurrence as a stored local date. */
function firstOccurrence(
  frequency: RecurrenceFrequency,
  next: TaskRecurrenceValue,
  dueDate: Date | undefined,
): string {
  return formatLocalDate(firstOccurrenceDate(frequency, next, dueDate));
}
