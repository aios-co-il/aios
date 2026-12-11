// Validates the summary model's extras reply into domain types (aios#1769).
// The reply is untrusted model output, so every field is checked here.
const MAX_TASKS = 40;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface SummaryTask {
  title: string;
  owner: string | null;
  /** YYYY-MM-DD, only when the meeting named or clearly implied a date. */
  due_date: string | null;
  /** The deadline as it was said, for example "עד יום רביעי". */
  due_text: string | null;
}

export interface SummaryExtras {
  short: string;
  tasks: Array<SummaryTask>;
}

/**
 * Validates model output into extras: trims text, drops tasks without a
 * title, keeps only real ISO dates and caps the list. Throws when the short
 * version is missing.
 */
export function parseSummaryExtras(raw: unknown): SummaryExtras {
  const value = isRecord(raw) ? raw : {};
  const short = typeof value.short === "string" ? value.short.trim() : "";
  if (!short) {
    throw new Error("summary extras have no short summary");
  }
  const rawTasks = Array.isArray(value.tasks) ? value.tasks : [];
  const tasks = rawTasks
    .filter(isRecord)
    .map(toSummaryTask)
    .filter((task): task is SummaryTask => task !== null)
    .slice(0, MAX_TASKS);
  return { short, tasks };
}

/** One task from model output, or null when it has no title. */
function toSummaryTask(raw: Record<string, unknown>): SummaryTask | null {
  const title = optionalText(raw.title);
  if (!title) {
    return null;
  }
  const dueDate = optionalText(raw.due_date);
  return {
    title: title.slice(0, 200),
    owner: optionalText(raw.owner),
    due_date: dueDate && isCalendarDate(dueDate) ? dueDate : null,
    due_text: optionalText(raw.due_text),
  };
}

/** True for a YYYY-MM-DD string that names a real day (no 2026-02-30). */
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** A trimmed non-empty string, or null. */
function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** True for a plain JSON object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
