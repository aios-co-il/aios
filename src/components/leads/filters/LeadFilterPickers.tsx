import type { Dispatch, SetStateAction } from "react";
import { FilterModeToggle } from "./FilterModeToggle";
import { MultiSelectFilter } from "./MultiSelectFilter";
import { matchSearch, summarizeSelection } from "./selection";
import { listActions } from "./listActions";
import type { FilterOptions, FilterState } from "./filterTypes";
import type { LeadFilterPickers as Pickers } from "./useLeadFilterPickers";

interface LeadFilterPickersProps extends FilterOptions {
  filters: FilterState;
  setFilters: Dispatch<SetStateAction<FilterState>>;
  pickers: Pickers;
}

/** The four multi-select filters: sales people, stages, response statuses and tags. */
export function LeadFilterPickers({
  filters,
  setFilters,
  pickers,
  salesPeople,
  pipelineStages,
  leadStatuses,
  allTags,
}: LeadFilterPickersProps) {
  const stagePrefix = filters.stageFilterMode === "hide" ? "הסתר: " : "";
  const statusPrefix =
    filters.responseStatusFilterMode === "hide" ? "הסתר: " : "";

  return (
    <>
      <MultiSelectFilter
        label="אנשי מכירות"
        summary={summarizeSelection({
          ids: filters.salesPersonIds,
          emptyLabel: "כל אנשי המכירות",
          noneLabel: "ללא שיוך",
          lookup: (id) => salesPeople.find((p) => p.id === id)?.full_name,
        })}
        selected={filters.salesPersonIds}
        picker={pickers.salesPerson}
        searchPlaceholder="חיפוש איש מכירות..."
        noneLabel="ללא שיוך"
        options={matchSearch(
          salesPeople,
          pickers.salesPerson.search,
          (sp) => sp.full_name,
        ).map((sp) => ({ id: sp.id, label: sp.full_name, dot: false }))}
        emptyText="לא נמצאו אנשי מכירות"
        {...listActions(setFilters, "salesPersonIds")}
      />
      <MultiSelectFilter
        label="שלב Pipeline"
        headerExtra={
          <FilterModeToggle
            value={filters.stageFilterMode}
            onChange={(mode) =>
              setFilters((prev) => ({ ...prev, stageFilterMode: mode }))
            }
          />
        }
        summary={summarizeSelection({
          ids: filters.stageIds,
          emptyLabel: "כל השלבים",
          prefix: stagePrefix,
          lookup: (id) => pipelineStages.find((s) => s.id === id)?.label,
        })}
        selected={filters.stageIds}
        picker={pickers.stage}
        searchPlaceholder="חיפוש שלב..."
        options={matchSearch(
          pipelineStages,
          pickers.stage.search,
          (s) => s.label,
        ).map((s) => ({
          id: s.id,
          label: s.label,
          dot: !!s.hexColor,
          color: s.hexColor,
        }))}
        emptyText="לא נמצאו שלבים"
        {...listActions(setFilters, "stageIds")}
      />
      <MultiSelectFilter
        label="סטטוס תגובה"
        headerExtra={
          <FilterModeToggle
            value={filters.responseStatusFilterMode}
            onChange={(mode) =>
              setFilters((prev) => ({
                ...prev,
                responseStatusFilterMode: mode,
              }))
            }
          />
        }
        summary={summarizeSelection({
          ids: filters.responseStatus,
          emptyLabel: "כל הסטטוסים",
          noneLabel: "ללא סטטוס",
          prefix: statusPrefix,
          lookup: (key) =>
            leadStatuses.find((s) => s.status_key === key)?.label,
        })}
        selected={filters.responseStatus}
        picker={pickers.status}
        searchPlaceholder="חיפוש סטטוס..."
        noneLabel="ללא סטטוס"
        options={matchSearch(
          leadStatuses,
          pickers.status.search,
          (s) => s.label,
        ).map((s) => ({
          id: s.status_key,
          label: s.label,
          dot: true,
          color: s.color,
        }))}
        emptyText="לא נמצאו סטטוסים"
        {...listActions(setFilters, "responseStatus")}
      />
      <MultiSelectFilter
        label="תגית"
        summary={summarizeSelection({
          ids: filters.tagIds,
          emptyLabel: "כל התגיות",
          noneLabel: "ללא תגית",
          lookup: (id) => allTags.find((t) => t.id === id)?.name,
        })}
        selected={filters.tagIds}
        picker={pickers.tag}
        searchPlaceholder="חיפוש תגית..."
        noneLabel="ללא תגית"
        options={matchSearch(allTags, pickers.tag.search, (t) => t.name).map(
          (t) => ({ id: t.id, label: t.name, dot: true, color: t.color }),
        )}
        emptyText="לא נמצאו תגיות"
        {...listActions(setFilters, "tagIds")}
      />
    </>
  );
}
