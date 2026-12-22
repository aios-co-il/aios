// Status filters on a trigger: read them from old and new saved shapes, and
// match them against a status-change event.
import { isAutomationStatusKind, encodeStatusSelection } from "./selection.ts";

export type StatusValue = string | number;

export type StatusFilter = {
  value: StatusValue;
  kind?: string | null;
};

function isStatusFilter(value: unknown): value is StatusFilter {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as StatusFilter).value === "string"
  );
}

/** The saved filters: the list form, else the single-status form; "any" is no filter. */
export function readStatusFilters(
  source:
    | {
        filter_statuses?: unknown;
        new_statuses?: unknown;
        filter_status?: StatusValue | null;
        filter_status_kind?: string | null;
        new_status?: StatusValue | null;
        status_kind?: string | null;
      }
    | null
    | undefined,
): Array<StatusFilter> {
  const listed = source?.filter_statuses ?? source?.new_statuses;
  if (Array.isArray(listed)) {
    return listed
      .filter(isStatusFilter)
      .filter((filter) => filter.value && filter.value !== "any");
  }
  const single =
    statusText(source?.filter_status) || statusText(source?.new_status);
  if (single && single !== "any") {
    return [
      {
        value: single,
        kind: source?.filter_status_kind || source?.status_kind || null,
      },
    ];
  }
  return [];
}

/** A saved filter matches the event key, and the kind when both sides recorded one. */
export function statusFilterMatches(
  filterStatus: StatusValue | null | undefined,
  filterKind: string | null | undefined,
  data: {
    status?: StatusValue | null;
    new_status?: StatusValue | null;
    status_kind?: string | null;
  },
): boolean {
  const normalizedFilter = statusText(filterStatus);
  if (!normalizedFilter || normalizedFilter === "any") {
    return true;
  }
  const dataStatus =
    statusText(data.new_status) || statusText(data.status) || "";
  if (dataStatus !== normalizedFilter) {
    return false;
  }
  if (filterKind && data.status_kind && filterKind !== data.status_kind) {
    return false;
  }
  return true;
}

/** Whether any active filter matches the event; no active filter matches everything. */
export function statusFiltersMatch(
  filters: Array<StatusFilter> | null | undefined,
  data: {
    status?: StatusValue | null;
    new_status?: StatusValue | null;
    status_kind?: string | null;
  },
): boolean {
  const active = (filters || []).filter(
    (filter) => filter.value && filter.value !== "any",
  );
  if (active.length === 0) {
    return true;
  }
  return active.some((filter) =>
    statusFilterMatches(filter.value, filter.kind, data),
  );
}

/** The saved filters as selection strings for the screens. */
export function encodeStoredTriggerFilters(
  source:
    | {
        filter_statuses?: unknown;
        new_statuses?: unknown;
        filter_status?: StatusValue | null;
        filter_status_kind?: string | null;
        new_status?: StatusValue | null;
        status_kind?: string | null;
      }
    | null
    | undefined,
): Array<string> {
  return readStatusFilters(source).map((filter) =>
    isAutomationStatusKind(filter.kind)
      ? encodeStatusSelection(filter.kind, String(filter.value))
      : String(filter.value),
  );
}

/** Legacy numeric ids, including zero, have the same identity as their stored text form. */
function statusText(value: StatusValue | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error("Invalid scalar automation status");
  }
  return String(value);
}
