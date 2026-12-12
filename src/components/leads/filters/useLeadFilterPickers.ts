import { useCallback } from "react";
import { usePickerState, type PickerState } from "./usePickerState";

export interface LeadFilterPickers {
  salesPerson: PickerState;
  stage: PickerState;
  status: PickerState;
  tag: PickerState;
}

/** State of the four multi-select filters, and a stable reset of their search boxes. */
export function useLeadFilterPickers(): {
  pickers: LeadFilterPickers;
  clearSearches: () => void;
} {
  const salesPerson = usePickerState();
  const stage = usePickerState();
  const status = usePickerState();
  const tag = usePickerState();
  const setStatusSearch = status.setSearch;
  const setTagSearch = tag.setSearch;
  const setSalesPersonSearch = salesPerson.setSearch;
  const setStageSearch = stage.setSearch;
  const clearSearches = useCallback(() => {
    setStatusSearch("");
    setTagSearch("");
    setSalesPersonSearch("");
    setStageSearch("");
  }, [setStatusSearch, setTagSearch, setSalesPersonSearch, setStageSearch]);
  return { pickers: { salesPerson, stage, status, tag }, clearSearches };
}
