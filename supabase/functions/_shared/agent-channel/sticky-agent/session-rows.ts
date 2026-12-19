import { z } from "npm:zod@3.25.76";

/** Keep the legacy empty-list and per-row fallback at the stored session boundary. */
export function readSessionRows(value: unknown) {
  return sessionRows.parse(value);
}

const sessionRows = z
  .array(z.object({ external_session_id: z.unknown().optional() }).catch({}))
  .catch([]);
