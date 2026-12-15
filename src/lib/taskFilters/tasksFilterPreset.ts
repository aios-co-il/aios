import {
  type TaskFilterState,
  type TaskPeriodFilter,
  type TaskRelatedKind,
  defaultTaskFilters,
} from "./taskFilterState";

/** The localStorage key of a user's saved task filters. */
export function tasksFilterPresetKey(userId: string): string {
  return `aios-tasks-filter-preset:${userId}`;
}

type StoredTasksFilterPreset = {
  campaignerId?: string;
  taskType?: string;
  association?: string;
  period?: string;
  relatedKind?: string;
  relatedId?: string;
  relatedLabel?: string;
  openClosed?: string;
  showAllRecurring?: boolean;
  clientId?: string;
};

/** A stored period, or the default when unknown. */
function parsePeriod(value?: string): TaskPeriodFilter {
  if (
    value === "week" ||
    value === "month" ||
    value === "quarter" ||
    value === "year" ||
    value === "all"
  ) {
    return value;
  }
  return defaultTaskFilters.period;
}

/** The stored related-entity filter, accepting the older clientId shape. */
function parseRelated(stored: StoredTasksFilterPreset | null | undefined): {
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
} {
  if (
    stored?.relatedKind === "client" ||
    stored?.relatedKind === "lead" ||
    stored?.relatedKind === "none"
  ) {
    return {
      relatedKind: stored.relatedKind,
      relatedId: stored.relatedId || "",
      relatedLabel: stored.relatedLabel || "",
    };
  }
  if (stored?.clientId === "none") {
    return { relatedKind: "none", relatedId: "", relatedLabel: "" };
  }
  if (stored?.clientId && stored.clientId !== "all") {
    return {
      relatedKind: "client",
      relatedId: stored.clientId,
      relatedLabel: "",
    };
  }
  return { relatedKind: "all", relatedId: "", relatedLabel: "" };
}

/** The filter state as stored. */
export function serializeTasksFilterPreset(
  filters: TaskFilterState,
): StoredTasksFilterPreset {
  return {
    campaignerId: filters.campaignerId,
    taskType: filters.taskType,
    association: filters.association,
    period: filters.period,
    relatedKind: filters.relatedKind,
    relatedId: filters.relatedId,
    relatedLabel: filters.relatedLabel,
    openClosed: filters.openClosed,
    showAllRecurring: filters.showAllRecurring,
  };
}

/** Filter state from a stored preset, with defaults for missing fields. */
export function parseTasksFilterPreset(
  stored: StoredTasksFilterPreset | null | undefined,
): TaskFilterState {
  const openClosed =
    stored?.openClosed === "all" ||
    stored?.openClosed === "done" ||
    stored?.openClosed === "open"
      ? stored.openClosed
      : defaultTaskFilters.openClosed;
  const related = parseRelated(stored);
  return {
    campaignerId: stored?.campaignerId || defaultTaskFilters.campaignerId,
    taskType: stored?.taskType || defaultTaskFilters.taskType,
    association: stored?.association || defaultTaskFilters.association,
    period: parsePeriod(stored?.period),
    ...related,
    openClosed,
    showAllRecurring: stored?.showAllRecurring === true,
  };
}

/** Whether the user saved task filters. */
export function hasTasksFilterPreset(userId?: string | null): boolean {
  if (!userId) {
    return false;
  }
  try {
    return Boolean(localStorage.getItem(tasksFilterPresetKey(userId)));
  } catch {
    return false;
  }
}

/** The user's saved task filters, or the defaults. */
export function readTasksFilterPreset(userId?: string | null): TaskFilterState {
  if (!userId) {
    return { ...defaultTaskFilters };
  }
  try {
    const raw = localStorage.getItem(tasksFilterPresetKey(userId));
    if (!raw) {
      return { ...defaultTaskFilters };
    }
    return parseTasksFilterPreset(JSON.parse(raw) as StoredTasksFilterPreset);
  } catch {
    return { ...defaultTaskFilters };
  }
}

/** Save the user's task filters. */
export function writeTasksFilterPreset(
  userId: string,
  filters: TaskFilterState,
): void {
  localStorage.setItem(
    tasksFilterPresetKey(userId),
    JSON.stringify(serializeTasksFilterPreset(filters)),
  );
}
