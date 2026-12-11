// Validates the public page's POST body; anything else is refused.
import type { SharedTaskAction } from "../_shared/meeting-summary/share-types.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Share tokens are 48 hex characters (24 random bytes). */
export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{48}$/.test(value);
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function calendarDay(value: unknown): string | null {
  if (typeof value !== "string" || !ISO_DAY.test(value)) {
    return null;
  }
  const day = new Date(`${value}T00:00:00Z`);
  return day.toISOString().slice(0, 10) === value ? value : null;
}

/** Returns the action the body asks for, or null when it is not valid. */
export function parseTaskAction(body: unknown): SharedTaskAction | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const raw = body as Record<string, unknown>;

  if (raw.action === "add_task") {
    const title = text(raw.title, 300);
    return title
      ? {
          action: "add_task",
          title,
          owner: text(raw.owner, 120),
          due_date: calendarDay(raw.due_date),
        }
      : null;
  }

  if (
    raw.action === "set_done" &&
    typeof raw.task_id === "string" &&
    UUID.test(raw.task_id) &&
    typeof raw.done === "boolean"
  ) {
    return { action: "set_done", task_id: raw.task_id, done: raw.done };
  }

  return null;
}
