/** The board's view filter, rebuilt only when an option it reads changes. */
import { useMemo } from "react";
import type { Task } from "../../taskTypes";
import { filterBoardViewTasks } from "../filterBoardViewTasks";
import type { BoardTasksOptions } from "./boardTasksTypes";

export function useBoardViewFilter(options: BoardTasksOptions) {
  const { tenantId, filters, campaignerFilter, mineIdentity, viewMode } =
    options;
  return useMemo(
    () => (rows: Array<Task>) =>
      filterBoardViewTasks(rows, {
        selectedAgency: options.selectedAgency,
        tenantId: tenantId ?? "",
        crossTenantAgencyIds: options.crossTenantAgencyIds,
        ownedAgencyShares: options.ownedAgencyShares,
        campaignerFilter,
        mineIdentity: mineIdentity ?? null,
        filters: {
          relatedKind: filters.relatedKind,
          relatedId: filters.relatedId,
          period: filters.period,
          showAllRecurring: filters.showAllRecurring,
        },
        viewMode,
        isViewingAs: options.isViewingAs,
        boardUserId: options.boardUserId,
      }),
    [
      options.selectedAgency,
      campaignerFilter,
      filters.relatedKind,
      filters.relatedId,
      filters.period,
      filters.showAllRecurring,
      viewMode,
      tenantId,
      options.crossTenantAgencyIds,
      options.ownedAgencyShares,
      mineIdentity,
      options.isViewingAs,
      options.boardUserId,
    ],
  );
}
