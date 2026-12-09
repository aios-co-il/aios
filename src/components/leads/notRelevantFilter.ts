import type { LeadValueFilterMode } from "@/lib/leadStageFilter";

export {
  NOT_RELEVANT_STATUS,
  notRelevantStatusKeys,
} from "../../../supabase/functions/_shared/leads/not-relevant.ts";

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
