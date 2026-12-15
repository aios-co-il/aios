import type { Dispatch, SetStateAction } from "react";
import { toggleId } from "./selection";
import type { FilterState } from "./filterTypes";

type ListKey = "salesPersonIds" | "stageIds" | "responseStatus" | "tagIds";

/** Toggle and clear handlers for one multi-select list of the filters. */
export function listActions(
  setFilters: Dispatch<SetStateAction<FilterState>>,
  key: ListKey,
) {
  return {
    onToggle(id: string) {
      setFilters((prev) => ({ ...prev, [key]: toggleId(prev[key], id) }));
    },
    onClear() {
      setFilters((prev) => ({ ...prev, [key]: [] }));
    },
  };
}
