import { useEffect, useState } from "react";
import { normalizeLeadValueFilterMode } from "@/lib/leadStageFilter";
import {
  emptyLeadFilters,
  type FilterState,
  type LeadFiltersDialogProps,
} from "./filterTypes";
import { useLeadFilterPickers } from "./useLeadFilterPickers";
import { useLeadPresetActions } from "./useLeadPresetActions";

/** The lead filters dialog's draft filters, pickers and actions. */
export function useLeadFiltersDialog(props: LeadFiltersDialogProps) {
  const { open, currentFilters, onApply, onOpenChange } = props;
  const [filters, setFilters] = useState<FilterState>(currentFilters);
  const { pickers, clearSearches } = useLeadFilterPickers();
  const presets = useLeadPresetActions(filters, props);

  // Sync with current filters when the dialog opens, or when they change while it is open.
  useEffect(() => {
    if (open) {
      setFilters({
        ...currentFilters,
        stageFilterMode: normalizeLeadValueFilterMode(
          currentFilters.stageFilterMode,
        ),
      });
      clearSearches();
    }
  }, [open, currentFilters, clearSearches]);

  function handleApply() {
    onApply(filters);
    onOpenChange(false);
  }

  function handleReset() {
    const resetFilters = emptyLeadFilters();
    setFilters(resetFilters);
    onApply(resetFilters);
    onOpenChange(false);
  }

  return { filters, setFilters, pickers, handleApply, handleReset, ...presets };
}
