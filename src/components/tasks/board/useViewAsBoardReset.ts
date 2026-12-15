import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import { defaultTaskFilters, type TaskFilterState } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";

export interface ViewAsResetInput {
  isViewingAs: boolean;
  viewAsUserId: string | null | undefined;
  tenantId: string | null | undefined;
  presetKeyRef: MutableRefObject<string | null>;
  appliedOwnerBoardDefaultRef: MutableRefObject<boolean>;
  setFilters: Dispatch<SetStateAction<TaskFilterState>>;
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>;
}

/** View-as preview: show the selected user's queue, not the admin's. */
export function useViewAsBoardReset({
  isViewingAs,
  viewAsUserId,
  tenantId,
  presetKeyRef,
  appliedOwnerBoardDefaultRef,
  setFilters,
  setLocalTasks,
}: ViewAsResetInput) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isViewingAs || !viewAsUserId) {
      return;
    }
    presetKeyRef.current = null;
    setFilters(defaultTaskFilters);
    setLocalTasks([]);
    appliedOwnerBoardDefaultRef.current = true;
    queryClient.removeQueries({ queryKey: ["tasks", tenantId] });
    queryClient.removeQueries({ queryKey: ["mine-task-identity"] });
  }, [
    isViewingAs,
    viewAsUserId,
    tenantId,
    queryClient,
    presetKeyRef,
    appliedOwnerBoardDefaultRef,
    setFilters,
    setLocalTasks,
  ]);
}
