import type { RecurrenceFrequency } from "@/lib/taskRecurrence";

export const DURATION_OPTIONS = [30, 60, 90, 120, 150, 180] as const;

/** The card frame every section of the task detail uses. */
export const FRAME =
  "rounded-xl border border-border/60 bg-card shadow-elevation-1 text-right";

/** The task fields the detail dialog reads. */
export interface TaskDetailTask {
  id: string;
  title: string;
  notes: string | null;
  status: string;
  priority: number;
  due_date: string | null;
  due_time: string | null;
  target_date?: string | null;
  client_id: string | null;
  lead_id: string | null;
  agency_id: string | null;
  campaigner_id: string | null;
  tenant_id: string | null;
  created_by?: string | null;
  created_at?: string;
  creator_name?: string | null;
  self_reminder_at?: string | null;
  google_calendar_event_id?: string | null;
  duration_minutes?: number | null;
  recurrence_frequency?: RecurrenceFrequency | null;
  recurrence_weekday?: number | null;
  recurrence_monthday?: number | null;
}

/** Identify valid dates while preserving the existing boolean result. */
export function isUsableDate(value: Date | undefined): value is Date {
  return Boolean(value && !Number.isNaN(value.getTime()));
}

/** Parses a stored date, or undefined when it is missing or invalid. */
export function parseOptionalDate(
  value: string | null | undefined,
): Date | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/** Up to two initials of a name, or "?". */
export function personInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("") || "?"
  );
}

/** One of the offered durations, else 30 minutes. */
export function normalizeDuration(minutes: number): number {
  return (DURATION_OPTIONS as ReadonlyArray<number>).includes(minutes)
    ? minutes
    : 30;
}

/** Items whose name contains the search text, case-insensitively. */
export function filterByName<T>(
  items: Array<T> | undefined,
  search: string,
  name: (item: T) => string | null | undefined,
): Array<T> {
  if (!items) {
    return [];
  }
  if (!search.trim()) {
    return items;
  }
  return items.filter((item) =>
    name(item)?.toLowerCase().includes(search.toLowerCase()),
  );
}

/** The open task, or a clear error when a write runs without one. */
export function requireTask<T>(task: T | null): T {
  if (!task) {
    throw new Error("לא נבחרה משימה");
  }
  return task;
}
