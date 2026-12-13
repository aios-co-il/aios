/** Advanced task filters: type, association and recurring tasks, applied or reset together. */
import { useState, useEffect, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RotateCcw } from "lucide-react";
import { defaultTaskFilters, type TaskFilterState } from "@/lib/taskFilters";
import { FilterSelect } from "./FilterSelect";
import { RecurringTasksCheckbox } from "./RecurringTasksCheckbox";
import { ASSOCIATION_OPTIONS, TASK_TYPE_OPTIONS } from "./taskFilterOptions";

interface TaskFiltersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentFilters: TaskFilterState;
  onApply: (filters: TaskFilterState) => void;
  /** Campaigner / client-lead / period controls — used on mobile so one icon holds every filter. */
  toolbarFilters?: ReactNode;
}

export function TaskFiltersDialog({
  open,
  onOpenChange,
  currentFilters,
  onApply,
  toolbarFilters,
}: TaskFiltersDialogProps) {
  const [filters, setFilters] = useState<TaskFilterState>(currentFilters);

  useEffect(() => {
    if (open) {
      setFilters(currentFilters);
    }
  }, [open, currentFilters]);

  function handleApply(): void {
    onApply(filters);
    onOpenChange(false);
  }

  function handleReset(): void {
    setFilters(defaultTaskFilters);
    onApply(defaultTaskFilters);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[500px] max-h-[90dvh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="text-xl">
            {toolbarFilters ? "פילטרים" : "סינון מתקדם"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {toolbarFilters && (
            <div className="space-y-2">
              <Label>סינון מהיר</Label>
              {toolbarFilters}
            </div>
          )}
          <FilterSelect
            label="סוג משימה"
            placeholder="בחר סוג משימה"
            value={filters.taskType}
            options={TASK_TYPE_OPTIONS}
            onChange={(val) =>
              setFilters((prev) => ({ ...prev, taskType: val }))
            }
          />
          <FilterSelect
            label="שיוך"
            placeholder="בחר סוג שיוך"
            value={filters.association}
            options={ASSOCIATION_OPTIONS}
            onChange={(val) =>
              setFilters((prev) => ({ ...prev, association: val }))
            }
          />
          <RecurringTasksCheckbox
            checked={filters.showAllRecurring}
            onChange={(checked) =>
              setFilters((prev) => ({ ...prev, showAllRecurring: checked }))
            }
          />
        </div>

        <DialogFooter className="flex gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleReset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            איפוס
          </Button>
          <Button onClick={handleApply} className="gap-2">
            החל פילטרים
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
