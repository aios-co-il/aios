export type OpenClosedFilter = "all" | "open" | "done";
export type TaskPeriodFilter = "all" | "week" | "month" | "quarter" | "year";
export type TaskRelatedKind = "all" | "none" | "client" | "lead";

export const TASK_PERIOD_OPTIONS: Array<{
  value: TaskPeriodFilter;
  label: string;
}> = [
  { value: "all", label: "כל התקופות" },
  { value: "week", label: "השבוע" },
  { value: "month", label: "החודש" },
  { value: "quarter", label: "3 חודשים האחרונים" },
  { value: "year", label: "שנה האחרונה" },
];

export interface TaskFilterState {
  campaignerId: string;
  taskType: string;
  association: string;
  period: TaskPeriodFilter;
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
  openClosed: OpenClosedFilter;
  /** When true, open recurring tasks stay visible before their due day (for editing / assignee preview). */
  showAllRecurring: boolean;
}

/**
 * The board opens on the signed-in user's queue: tasks assigned to them and
 * tasks they assigned to someone else.
 */
export const defaultTaskFilters: TaskFilterState = {
  campaignerId: "mine_assigned",
  taskType: "all",
  association: "all",
  period: "all",
  relatedKind: "all",
  relatedId: "",
  relatedLabel: "",
  openClosed: "open",
  showAllRecurring: false,
};

/** Whether the campaigner filter is one of the "mine" queues. */
export function isMineQueueFilter(campaignerFilter: string): boolean {
  return campaignerFilter === "mine" || campaignerFilter === "mine_assigned";
}
