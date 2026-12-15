import { CalendarDays } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { TASK_PERIOD_OPTIONS, type TaskPeriodFilter } from "@/lib/taskFilters";

interface PeriodFilterSelectProps {
  period: TaskPeriodFilter;
  onChange: (value: TaskPeriodFilter) => void;
  stacked: boolean;
}

export function PeriodFilterSelect({
  period,
  onChange,
  stacked,
}: PeriodFilterSelectProps) {
  return (
    <Select
      value={period}
      onValueChange={(value) => onChange(value as TaskPeriodFilter)}
    >
      <SelectTrigger
        className={cn(
          "text-xs bg-card gap-1 px-2",
          stacked ? "h-10 w-full" : "h-8 w-[128px]",
        )}
      >
        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
        <SelectValue placeholder="תקופה" />
      </SelectTrigger>
      <SelectContent>
        {TASK_PERIOD_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
