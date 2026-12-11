import { format, startOfDay } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import {
  buildTasksBoardScopeOrFilter,
  resolveTasksBoardScope,
  type OwnedAgencyShare,
} from "@/lib/taskBoardAgency";
import {
  isMineQueueFilter,
  resolveTaskPeriodStart,
  type MineTaskIdentity,
} from "@/lib/taskFilters";

import type { TaskFilterState } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";
import type { BoardDateRange } from "./boardDates";
import {
  applyBoardFilters,
  applyCampaignerScope,
  buildBoardDueOrFilter,
  TASK_BOARD_SELECT,
} from "./boardTaskQuery";
import {
  attachCreatorNames,
  dedupeTasksById,
  fetchCollaboratorTaskIds,
  fetchMissingCollaboratorTasks,
  fetchOpenRecurringTasks,
} from "./boardTaskRows";
import type { ViewMode } from "./viewMode";

export interface BoardTasksInput {
  tenantId: string;
  crossTenantAgencyIds: Array<string>;
  ownedAgencyShares: Array<OwnedAgencyShare>;
  dateRange: BoardDateRange;
  viewMode: ViewMode;
  filters: TaskFilterState;
  campaignerFilter: string;
  mineIdentity: MineTaskIdentity | undefined;
}

/** Fetches the tasks for the current view, plus overdue and unscheduled ones. */
export async function fetchBoardTasks(
  input: BoardTasksInput,
): Promise<Array<Task>> {
  const { filters, campaignerFilter, mineIdentity } = input;
  // Tenant scope only. The header agency is applied after the fetch, on the
  // task's effective agency (its client's agency when it has one), because
  // `tasks.agency_id` alone both leaks foreign clients and hides tasks that
  // do belong to the selected agency.
  const boardScope = resolveTasksBoardScope({
    tenantId: input.tenantId,
    crossTenantAgencyIds: input.crossTenantAgencyIds,
    ownedAgencyShares: input.ownedAgencyShares,
  });
  const collaboratorTaskIds = await fetchCollaboratorTaskIds(
    collaboratorScopeIds(campaignerFilter, mineIdentity),
  );
  const dueOr = boardDueOrFilter(input);

  let query = supabase
    .from("tasks")
    .select(TASK_BOARD_SELECT)
    .or(buildTasksBoardScopeOrFilter(boardScope))
    .or(dueOr);

  // Personal queue: assigned to me ("mine") or assigned to me + created by me.
  // Collaborator tasks are fetched in a second query.
  const scoped = applyCampaignerScope(query, campaignerFilter, mineIdentity);
  if (scoped.mineQueueEmpty && collaboratorTaskIds.length === 0) {
    return [];
  }
  query = applyBoardFilters(scoped.query, filters);

  let taskRows: Array<Task> = [];
  if (!scoped.mineQueueEmpty) {
    const { data, error } = await query
      .order("due_date", { ascending: true })
      .order("created_at", { ascending: true })
      .order("sort_order", { ascending: true });

    if (error) {
      throw error;
    }
    taskRows = (data || []) as Array<Task>;
  }

  if (collaboratorTaskIds.length > 0) {
    const have = new Set(taskRows.map((task) => task.id));
    const missing = collaboratorTaskIds.filter((id) => !have.has(id));
    taskRows = taskRows.concat(
      await fetchMissingCollaboratorTasks({
        taskIds: missing,
        boardScope,
        dueOr,
        filters,
      }),
    );
  }

  const collabSet = new Set(collaboratorTaskIds);
  taskRows = dedupeTasksById(taskRows).map((task) =>
    collabSet.has(task.id) ? { ...task, collaborator_for_me: true } : task,
  );

  if (filters.showAllRecurring) {
    const recurring = await fetchOpenRecurringTasks({
      boardScope,
      filters,
      campaignerFilter,
      mineIdentity,
    });
    taskRows = dedupeTasksById(taskRows.concat(recurring));
  }

  return attachCreatorNames(taskRows);
}

/** Campaigners whose collaborator tasks join the queue. */
function collaboratorScopeIds(
  campaignerFilter: string,
  mineIdentity: MineTaskIdentity | undefined,
): Array<string> {
  if (isMineQueueFilter(campaignerFilter)) {
    return mineIdentity?.campaignerIds ?? [];
  }
  return campaignerFilter !== "all" && campaignerFilter !== "none"
    ? [campaignerFilter]
    : [];
}

/** The date clause for the view; the chat view honours the period filter. */
function boardDueOrFilter(input: BoardTasksInput): string {
  const periodStart =
    input.viewMode === "chat"
      ? resolveTaskPeriodStart(input.filters.period)
      : undefined;
  return buildBoardDueOrFilter({
    viewMode: input.viewMode,
    today: format(startOfDay(new Date()), "yyyy-MM-dd"),
    rangeStart: format(input.dateRange.start, "yyyy-MM-dd"),
    rangeEnd: format(input.dateRange.end, "yyyy-MM-dd"),
    activitySince: periodStart ? format(periodStart, "yyyy-MM-dd") : undefined,
  });
}
