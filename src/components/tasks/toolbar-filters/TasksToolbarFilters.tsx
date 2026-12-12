import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TaskPeriodFilter, TaskRelatedKind } from "@/lib/taskFilters";
import { CampaignerFilterSelect } from "./CampaignerFilterSelect";
import { PeriodFilterSelect } from "./PeriodFilterSelect";
import { RelatedPicker } from "./RelatedPicker";
import type { TaskRelatedPick, ToolbarLead } from "./relatedLabels";

export type { TaskRelatedPick } from "./relatedLabels";

interface TasksToolbarFiltersProps {
  campaignerFilter: string;
  onCampaignerFilterChange: (value: string) => void;
  campaignerFilterDisabled?: boolean;
  campaignersList: Array<{ id: string; full_name: string }>;
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
  onRelatedChange: (value: TaskRelatedPick) => void;
  clientsList: Array<{ id: string; name: string }>;
  leadsList: Array<ToolbarLead>;
  period: TaskPeriodFilter;
  onPeriodChange: (value: TaskPeriodFilter) => void;
  onSaveFilterPreset?: () => void;
  saveDisabled?: boolean;
  layout?: "inline" | "stacked";
}

export function TasksToolbarFilters({
  campaignerFilter,
  onCampaignerFilterChange,
  campaignerFilterDisabled,
  campaignersList,
  relatedKind,
  relatedId,
  relatedLabel,
  onRelatedChange,
  clientsList,
  leadsList,
  period,
  onPeriodChange,
  onSaveFilterPreset,
  saveDisabled,
  layout = "inline",
}: TasksToolbarFiltersProps) {
  const stacked = layout === "stacked";
  return (
    <div
      className={cn(
        stacked
          ? "flex flex-col gap-3 w-full"
          : "flex items-center gap-1.5 flex-nowrap min-w-0",
      )}
    >
      <CampaignerFilterSelect
        value={campaignerFilter}
        onChange={onCampaignerFilterChange}
        disabled={campaignerFilterDisabled}
        campaigners={campaignersList}
        stacked={stacked}
      />
      <RelatedPicker
        relatedKind={relatedKind}
        relatedId={relatedId}
        relatedLabel={relatedLabel}
        onRelatedChange={onRelatedChange}
        clientsList={clientsList}
        leadsList={leadsList}
        stacked={stacked}
      />
      <PeriodFilterSelect
        period={period}
        onChange={onPeriodChange}
        stacked={stacked}
      />
      {onSaveFilterPreset && (
        <Button
          variant="outline"
          className={cn(
            "gap-1 px-2 text-xs shrink-0",
            stacked ? "h-10 w-full" : "h-8",
          )}
          onClick={onSaveFilterPreset}
          disabled={saveDisabled}
        >
          <Bookmark className="h-3.5 w-3.5" />
          שמור
        </Button>
      )}
    </div>
  );
}
