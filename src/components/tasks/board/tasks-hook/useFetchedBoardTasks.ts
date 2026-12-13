/**
 * The board's tasks query: keyed by everything the fetch reads, and idle
 * until there is a tenant, a board user and, for a "mine" queue, the user's
 * identity.
 */
import { skipToken, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { isMineQueueFilter } from "@/lib/taskFilters";
import { fetchBoardTasks } from "../fetchBoardTasks";
import type { BoardTasksOptions } from "./boardTasksTypes";

export function useFetchedBoardTasks(options: BoardTasksOptions) {
  const {
    tenantId,
    filters,
    campaignerFilter,
    mineIdentity,
    viewMode,
    dateRange,
  } = options;
  return useQuery({
    queryKey: [
      "tasks",
      tenantId,
      options.crossTenantAgencyIds,
      options.ownedAgencyShares,
      options.agencyIds.join(","),
      viewMode === "chat" ? "chat" : format(dateRange.start, "yyyy-MM-dd"),
      viewMode === "chat" ? "chat" : format(dateRange.end, "yyyy-MM-dd"),
      filters,
      campaignerFilter,
      viewMode,
      mineIdentity?.campaignerIds.join(","),
      options.selectedAgency,
      options.isViewingAs,
      options.viewAsUserId,
      options.boardUserId,
    ],
    queryFn:
      tenantId &&
      options.boardUserId &&
      (isMineQueueFilter(campaignerFilter) ? options.mineIdentityReady : true)
        ? () => fetchBoardTasks({ ...options, tenantId })
        : skipToken,
    staleTime: 1000 * 60,
  });
}
