import { startOfDay } from "date-fns";

import { shouldShowRecurringTaskOnBoard } from "@/lib/recurringTaskBoardFilter";
import {
  filterTasksByBoardTenantScope,
  filterTasksBySelectedAgency,
  type OwnedAgencyShare,
} from "@/lib/taskBoardAgency";
import {
  filterTasksByCampaignerBoardFilter,
  filterTasksByRelatedEntity,
  filterTasksForBoardUserPreview,
  resolveTaskPeriodStart,
  taskMatchesActivityPeriod,
  type MineTaskIdentity,
} from "@/lib/taskFilters";

import type { TaskFilterState } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";
import type { ViewMode } from "./viewMode";

export interface BoardViewFilterOptions {
  selectedAgency: string | null;
  tenantId: string;
  crossTenantAgencyIds: Array<string>;
  ownedAgencyShares: Array<OwnedAgencyShare>;
  campaignerFilter: string;
  mineIdentity: MineTaskIdentity | null;
  filters: Pick<
    TaskFilterState,
    "relatedKind" | "relatedId" | "period" | "showAllRecurring"
  >;
  viewMode: ViewMode;
  isViewingAs: boolean;
  boardUserId: string | null;
}

/**
 * Narrows fetched rows to what the board shows: the header agency, the tenant
 * scope, the campaigner and related-entity filters, the chat period, a
 * view-as preview and the recurring-task rule.
 */
export function filterBoardViewTasks(
  rows: Array<Task>,
  options: BoardViewFilterOptions,
): Array<Task> {
  const { filters } = options;
  let filtered = filterTasksByBoardTenantScope(
    filterTasksBySelectedAgency(rows, options.selectedAgency),
    options.tenantId,
    options.crossTenantAgencyIds,
    options.ownedAgencyShares,
  );
  filtered = filterTasksByCampaignerBoardFilter(
    filtered,
    options.campaignerFilter,
    options.mineIdentity,
  );
  filtered = filterTasksByRelatedEntity(
    filtered,
    filters.relatedKind,
    filters.relatedId,
  );
  if (options.viewMode === "chat") {
    const periodStart = resolveTaskPeriodStart(filters.period);
    if (periodStart) {
      filtered = filtered.filter((task) =>
        taskMatchesActivityPeriod(task, periodStart),
      );
    }
  }
  if (options.isViewingAs && options.boardUserId) {
    filtered = filterTasksForBoardUserPreview(
      filtered,
      options.boardUserId,
      options.mineIdentity,
    );
  }
  return filtered.filter((task) =>
    shouldShowRecurringTaskOnBoard(task, {
      showAllRecurring: filters.showAllRecurring,
      asOf: startOfDay(new Date()),
    }),
  );
}
