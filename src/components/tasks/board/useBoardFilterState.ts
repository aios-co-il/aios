import { useLayoutEffect, useRef, useState } from "react";

import { hasTasksFilterPreset, readTasksFilterPreset } from "@/lib/taskFilters";

import { defaultTaskFilters, type TaskFilterState } from "../TaskFiltersDialog";

/**
 * Holds the board filters. Everyone lands on their own queue: tasks assigned
 * to the staff member linked on the user (profiles.campaigner_id /
 * sales_person_id), or the default they saved.
 */
export function useBoardFilterState(
  isViewingAs: boolean,
  userId: string | undefined,
) {
  const [filters, setFilters] = useState<TaskFilterState>(defaultTaskFilters);
  const appliedOwnerBoardDefaultRef = useRef(false);
  const presetKeyRef = useRef<string | null>(null);
  const effectiveCampaignerFilter = isViewingAs ? "mine" : filters.campaignerId;

  useLayoutEffect(() => {
    if (isViewingAs || !userId) {
      return;
    }
    if (presetKeyRef.current === userId) {
      return;
    }
    presetKeyRef.current = userId;
    setFilters(readTasksFilterPreset(userId));
    if (hasTasksFilterPreset(userId)) {
      appliedOwnerBoardDefaultRef.current = true;
    }
  }, [isViewingAs, userId]);

  return {
    filters,
    setFilters,
    effectiveCampaignerFilter,
    appliedOwnerBoardDefaultRef,
    presetKeyRef,
  };
}
