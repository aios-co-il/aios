import { CalendarDays, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { chipClass } from "./chipClass";
import { ExecutionCalendar, TargetCalendar } from "./QuickTaskCalendars";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface DateChipsProps {
  model: QuickTaskInputModel;
  disabled?: boolean;
}

/** The execution-date and deadline chips of the wide layout. */
export function DateChips({ model, disabled }: DateChipsProps) {
  const { form } = model;
  return (
    <>
      <Popover open={form.executionOpen} onOpenChange={form.setExecutionOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              chipClass(Boolean(form.executionDate)),
              "max-w-[150px]",
              form.executionDate && "border-primary/40 bg-primary/5",
            )}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{model.executionLabel}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3 z-50 space-y-3" align="start">
          <ExecutionCalendar
            date={form.executionDate}
            time={form.executionTime}
            disabled={disabled}
            onDate={form.setExecutionDate}
            onTime={form.setExecutionTime}
          />
        </PopoverContent>
      </Popover>
      <Popover open={form.targetOpen} onOpenChange={form.setTargetOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-8 gap-1 text-xs min-w-0 max-w-[130px]",
              form.targetDate &&
                "border-brand-highlight/60 bg-surface-status-yellow",
            )}
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{model.targetLabel}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3 z-50 space-y-2" align="start">
          <TargetCalendar date={form.targetDate} onDate={form.setTargetDate} />
        </PopoverContent>
      </Popover>
    </>
  );
}
