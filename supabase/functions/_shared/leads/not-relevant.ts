import type { Enums } from "../database.types.ts";

/** The built-in "לא רלוונטי" response status. */
export const NOT_RELEVANT_STATUS =
  "not_relevant" satisfies Enums<"lead_response_status">;

const NOT_RELEVANT_LABEL = "לא רלוונטי";

/**
 * Response-status keys that mean "not relevant": the built-in key, plus any
 * custom status a tenant labelled "לא רלוונטי". The leads screen and Carmen's
 * list_leads hide these by default.
 */
export function notRelevantStatusKeys(
  statuses: ReadonlyArray<{ status_key: string; label: string }>,
): Array<string> {
  const keys = new Set<string>([NOT_RELEVANT_STATUS]);
  for (const status of statuses) {
    if (status.label.trim() === NOT_RELEVANT_LABEL) {
      keys.add(status.status_key);
    }
  }
  return [...keys];
}
