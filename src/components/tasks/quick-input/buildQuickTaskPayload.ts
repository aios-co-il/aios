import { format } from "date-fns";
import {
  computeFirstOccurrenceDate,
  formatLocalDate,
} from "@/lib/taskRecurrence";
import type { TaskRecurrenceValue } from "../TaskRecurrenceFields";
import type { QuickTaskPayload } from "./quickTaskTypes";

export interface QuickTaskDraft {
  title: string;
  clientId: string | null;
  campaignerId: string | null;
  collaboratorIds: Array<string>;
  reminderAt: string | null;
  executionDate: Date | undefined;
  executionTime: string | null;
  targetDate: Date | undefined;
  recurrence: TaskRecurrenceValue;
}

/** The new task as the caller saves it; a recurring task starts on its first occurrence. */
export function buildQuickTaskPayload(draft: QuickTaskDraft): QuickTaskPayload {
  const { executionDate, recurrence } = draft;
  let nextExecutionDate = executionDate
    ? format(executionDate, "yyyy-MM-dd")
    : null;
  let nextExecutionTime = draft.executionTime ?? null;
  if (recurrence.frequency) {
    const first = computeFirstOccurrenceDate({
      frequency: recurrence.frequency,
      weekday: recurrence.weekday,
      monthday: recurrence.monthday,
      preferredDate: executionDate,
    });
    nextExecutionDate = formatLocalDate(first);
    nextExecutionTime = recurrence.time ?? nextExecutionTime;
  }

  return {
    title: draft.title,
    clientId: draft.clientId,
    campaignerId: draft.campaignerId,
    collaboratorIds: draft.collaboratorIds,
    selfReminderAt: draft.reminderAt
      ? new Date(draft.reminderAt).toISOString()
      : null,
    executionDate: nextExecutionDate,
    executionTime: nextExecutionTime,
    targetDate: draft.targetDate
      ? format(draft.targetDate, "yyyy-MM-dd")
      : null,
    recurrenceFrequency: recurrence.frequency,
    recurrenceWeekday:
      recurrence.frequency === "weekly" ? recurrence.weekday : null,
    recurrenceMonthday:
      recurrence.frequency === "monthly" ? recurrence.monthday : null,
  };
}
