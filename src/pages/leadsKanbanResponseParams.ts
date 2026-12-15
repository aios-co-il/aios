import {
  normalizeLeadValueFilterMode,
  type LeadValueFilterMode,
} from "@/lib/leadStageFilter";

/**
 * Kanban `p_response_statuses` cannot exclude values or keep SQL nulls.
 * Those cases return null and are filtered on the client.
 */
export function kanbanResponseStatuses(
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): Array<string> | null {
  if (selected.length === 0) {
    return null;
  }
  if (normalizeLeadValueFilterMode(mode) === "hide") {
    return null;
  }
  if (selected.includes("none")) {
    return null;
  }
  return [...selected];
}

/**
 * Kanban `p_hide_response_statuses`: the statuses a hide filter drops on the
 * server, keeping leads with no status. Hiding "none" stays on the client.
 */
export function kanbanHiddenResponseStatuses(
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): Array<string> | null {
  if (normalizeLeadValueFilterMode(mode) !== "hide") {
    return null;
  }
  if (selected.length === 0 || selected.includes("none")) {
    return null;
  }
  return [...selected];
}

/** The response-status arguments of `get_leads_by_stages` for a filter. */
export function kanbanResponseRpcParams(
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): {
  p_response_statuses?: Array<string>;
  p_hide_response_statuses?: Array<string>;
} {
  return {
    p_response_statuses: kanbanResponseStatuses(selected, mode) ?? undefined,
    p_hide_response_statuses:
      kanbanHiddenResponseStatuses(selected, mode) ?? undefined,
  };
}
