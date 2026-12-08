import type { Enums } from "@/integrations/supabase/types";
import type { LeadValueFilterMode } from "@/lib/leadStageFilter";

/** The built-in "לא רלוונטי" response status. */
export const NOT_RELEVANT_STATUS =
  "not_relevant" satisfies Enums<"lead_response_status">;

const NOT_RELEVANT_LABEL = "לא רלוונטי";

/**
 * Response-status keys that mean "not relevant": the built-in key, plus any
 * custom status a tenant labelled "לא רלוונטי".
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

export interface ResponseStatusFilter {
  selected: Array<string>;
  mode: LeadValueFilterMode;
}

/**
 * The response-status filter the leads queries run: not-relevant leads are
 * hidden unless `showNotRelevant` is on or the user chose to show one of them.
 */
export function withNotRelevantHidden(
  filter: ResponseStatusFilter,
  showNotRelevant: boolean,
  notRelevantKeys: ReadonlyArray<string>,
): ResponseStatusFilter {
  if (showNotRelevant || notRelevantKeys.length === 0) {
    return filter;
  }
  if (filter.selected.length === 0) {
    return { selected: [...notRelevantKeys], mode: "hide" };
  }
  if (filter.mode === "show") {
    return filter;
  }
  const selected = [...filter.selected];
  for (const key of notRelevantKeys) {
    if (!selected.includes(key)) {
      selected.push(key);
    }
  }
  return { selected, mode: "hide" };
}
