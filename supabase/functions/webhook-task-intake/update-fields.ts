import type { TaskPayload } from "./task-payload.ts";

const UPDATABLE = [
  "status",
  "title",
  "notes",
  "due_date",
  "due_time",
  "priority",
  "campaigner_id",
  "client_id",
  "lead_id",
  "sales_person_id",
] as const;

/** The task columns an update sets: only the fields the caller sent. */
export function updateFields(payload: TaskPayload): Record<string, unknown> {
  const updateData: Record<string, unknown> = {};
  for (const field of UPDATABLE) {
    if (payload[field] !== undefined) {
      updateData[field] = payload[field];
    }
  }
  return updateData;
}
