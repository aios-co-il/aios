import type { LeadValueFilterMode } from "@/lib/leadStageFilter";
import {
  DEFAULT_LEAD_DATE_FIELD,
  type LeadDateField,
} from "@/lib/leadDateRange";

export interface FilterState {
  searchQuery: string;
  salesPersonIds: Array<string>;
  stageIds: Array<string>;
  stageFilterMode: LeadValueFilterMode;
  responseStatus: Array<string>;
  responseStatusFilterMode: LeadValueFilterMode;
  tagIds: Array<string>;
  startDate: Date | undefined;
  endDate: Date | undefined;
  /** The lead date the range applies to. */
  dateField: LeadDateField;
  followUpToday: boolean; // Follow-up date is today (Israel)
  followUpOverdue: boolean; // Follow-up date is before today
  /** Off by default: leads marked "לא רלוונטי" are hidden. */
  showNotRelevant: boolean;
}

export interface EditingPreset {
  id: string;
  name: string;
}

export interface FilterOptions {
  salesPeople: Array<{ id: string; full_name: string }>;
  pipelineStages: Array<{
    id: string;
    label: string;
    color?: string;
    hexColor?: string;
  }>;
  leadStatuses: Array<{ status_key: string; label: string; color: string }>;
  allTags: Array<{ id: string; name: string; color: string }>;
}

export interface LeadFiltersDialogProps extends FilterOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentFilters: FilterState;
  /** `presetId` is the preset the filters were just saved as; none means no preset. */
  onApply: (filters: FilterState, presetId?: string) => void;
  editingPreset?: EditingPreset | null;
  onPresetUpdated?: () => void;
}

/** The filters "reset" applies: everything cleared, not-relevant leads hidden. */
export function emptyLeadFilters(): FilterState {
  return {
    searchQuery: "",
    salesPersonIds: [],
    stageIds: [],
    stageFilterMode: "show",
    responseStatus: [],
    responseStatusFilterMode: "show",
    tagIds: [],
    startDate: undefined,
    endDate: undefined,
    dateField: DEFAULT_LEAD_DATE_FIELD,
    followUpToday: false,
    followUpOverdue: false,
    showNotRelevant: false,
  };
}

/** Whether any filter beyond the search box is set. */
export function hasActiveLeadFilters(filters: FilterState): boolean {
  return (
    filters.salesPersonIds.length > 0 ||
    filters.stageIds.length > 0 ||
    filters.responseStatus.length > 0 ||
    filters.tagIds.length > 0 ||
    !!filters.startDate ||
    !!filters.endDate ||
    filters.followUpToday ||
    filters.followUpOverdue ||
    filters.showNotRelevant
  );
}
