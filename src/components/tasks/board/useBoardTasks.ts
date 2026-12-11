import { useEffect, useMemo, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";

import { syncLocalTasksForAgencyFilter } from "@/lib/taskBoardAgency";
import { isMineQueueFilter } from "@/lib/taskFilters";

import type { Task } from "../taskTypes";
import { fetchBoardTasks, type BoardTasksInput } from "./fetchBoardTasks";
import {
  filterBoardViewTasks,
  type BoardViewFilterOptions,
} from "./filterBoardViewTasks";
import {
  useViewAsBoardReset,
  type ViewAsResetInput,
} from "./useViewAsBoardReset";

interface BoardTasksOptions
  extends
    Omit<BoardTasksInput, "tenantId">,
    Omit<BoardViewFilterOptions, "tenantId" | "mineIdentity" | "filters">,
    Omit<ViewAsResetInput, "setLocalTasks"> {
  tenantId: string | null | undefined;
  agencyIds: Array<string>;
  viewAsUserId: string | null | undefined;
  mineIdentityReady: boolean;
}

/**
 * Loads the board's tasks and keeps an optimistic local copy, narrowed to
 * what the current filters show.
 */
export function useBoardTasks(options: BoardTasksOptions) {
  const {
    tenantId,
    filters,
    campaignerFilter,
    mineIdentity,
    viewMode,
    dateRange,
  } = options;
  const {
    data: fetchedTasks = [],
    isLoading,
    isFetching,
    isSuccess,
    isError,
    error: tasksError,
  } = useQuery({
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

  // Local tasks state for optimistic updates
  const [localTasks, setLocalTasks] = useState<Array<Task>>([]);

  useViewAsBoardReset({ ...options, setLocalTasks });

  const applyBoardViewFilters = useMemo(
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

  // Fingerprint of the fetched rows the sync below depends on.
  const fetchedFingerprint = JSON.stringify(
    fetchedTasks?.map(
      (t) =>
        `${t.id}_${t.agency_id}_${t.duration_minutes}_${t.status}_${t.campaigner_id}_${t.client_id}`,
    ),
  );

  useEffect(() => {
    if (isError) {
      return;
    }
    if (!isSuccess && !isFetching) {
      return;
    }
    // Sync with server results (including empty). While a refetch is in flight we keep
    // previous rows to avoid an empty flash — but ALWAYS narrow by selectedAgency so the
    // header agency filter cannot leave other agencies' tasks on the board.
    const next = syncLocalTasksForAgencyFilter({
      isFetching,
      fetchedTasks,
      previousLocal: localTasks,
      selectedAgency: options.selectedAgency,
      applyCampaignerFilter: applyBoardViewFilters,
    });
    setLocalTasks(next);
    // Intentionally depend on the fingerprint of fetched rows + agency + fetching, not
    // localTasks (that would loop). Same fingerprint style as before, plus agency_id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isFetching,
    isSuccess,
    isError,
    options.selectedAgency,
    campaignerFilter,
    options.isViewingAs,
    options.boardUserId,
    applyBoardViewFilters,
    fetchedFingerprint,
  ]);

  useEffect(() => {
    if (!isError || !tasksError) {
      return;
    }
    console.error("[tasks] fetch failed", tasksError);
    toast.error("שגיאה בטעינת משימות");
  }, [isError, tasksError]);

  // Team board: header agency narrows rows. Personal "mine" queue is the linked
  // staff member's assignments across every agency.
  const tasks = useMemo(
    () => applyBoardViewFilters(localTasks),
    [localTasks, applyBoardViewFilters],
  );

  return { tasks, localTasks, setLocalTasks, isLoading };
}
