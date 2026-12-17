import type { DetailTask } from "./CampaignerTasksTabTypes";

import type { RecurrenceFrequency } from "@/lib/taskRecurrence";

export const RECURRENCE_FREQUENCIES: ReadonlyArray<RecurrenceFrequency> = [
  "daily",
  "weekly",
  "monthly",
];

/** To Detail Task. */
export function toDetailTask(
  task: Omit<DetailTask, "recurrence_frequency"> & {
    recurrence_frequency?: string | null;
  },
): DetailTask {
  const frequency = task.recurrence_frequency;
  return {
    ...task,
    recurrence_frequency:
      RECURRENCE_FREQUENCIES.find((f) => f === frequency) ?? null,
  };
}
