import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { syncLocalTasksForAgencyFilter } from "@/lib/taskBoardAgency";

import type { Task } from "../taskTypes";
import type { BoardTasksOptions } from "./tasks-hook/boardTasksTypes";
import { useBoardViewFilter } from "./tasks-hook/useBoardViewFilter";
import { useFetchedBoardTasks } from "./tasks-hook/useFetchedBoardTasks";
import { useViewAsBoardReset } from "./useViewAsBoardReset";

/**
 * Loads the board's tasks and keeps an optimistic local copy, narrowed to
 * what the current filters show.
 */
export function useBoardTasks(options: BoardTasksOptions) {
  const {
    data: fetchedTasks = [],
    isLoading,
    isFetching,
    isSuccess,
    isError,
    error: tasksError,
  } = useFetchedBoardTasks(options);
  const { campaignerFilter } = options;

  // Local tasks state for optimistic updates
  const [localTasks, setLocalTasks] = useState<Array<Task>>([]);

  useViewAsBoardReset({ ...options, setLocalTasks });

  const applyBoardViewFilters = useBoardViewFilter(options);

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
