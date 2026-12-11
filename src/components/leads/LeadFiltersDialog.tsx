import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LeadFiltersFooter } from "./LeadFiltersFooter";
import { LeadDateRangeFields } from "./LeadDateRangeFields";
import { LeadFollowUpFilterFields } from "./LeadFollowUpFilterFields";
import { LeadFilterPickers } from "./filters/LeadFilterPickers";
import { useLeadFiltersDialog } from "./filters/useLeadFiltersDialog";
import {
  hasActiveLeadFilters,
  type LeadFiltersDialogProps,
} from "./filters/filterTypes";

export type { FilterState } from "./filters/filterTypes";

export function LeadFiltersDialog(props: LeadFiltersDialogProps) {
  const { open, onOpenChange, editingPreset } = props;
  const dialog = useLeadFiltersDialog(props);
  const { filters, setFilters } = dialog;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {editingPreset
              ? `עריכת פריסט: ${editingPreset.name}`
              : "סינון לידים"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-4">
          <LeadFilterPickers
            filters={filters}
            setFilters={setFilters}
            pickers={dialog.pickers}
            salesPeople={props.salesPeople}
            pipelineStages={props.pipelineStages}
            leadStatuses={props.leadStatuses}
            allTags={props.allTags}
          />

          <LeadDateRangeFields
            range={{
              field: filters.dateField,
              start: filters.startDate,
              end: filters.endDate,
            }}
            onChange={(change) =>
              setFilters((prev) => ({ ...prev, ...change }))
            }
          />

          <LeadFollowUpFilterFields
            today={filters.followUpToday}
            overdue={filters.followUpOverdue}
            showNotRelevant={filters.showNotRelevant}
            onChange={(change) =>
              setFilters((prev) => ({ ...prev, ...change }))
            }
          />
        </div>

        <LeadFiltersFooter
          isEditingPreset={!!editingPreset}
          hasActiveFilters={hasActiveLeadFilters(filters)}
          isSaving={dialog.isSaving}
          isUpdating={dialog.isUpdating}
          onReset={dialog.handleReset}
          onApply={dialog.handleApply}
          onUpdatePreset={dialog.handleUpdatePreset}
          onSavePreset={dialog.handleSavePreset}
        />
      </DialogContent>
    </Dialog>
  );
}
