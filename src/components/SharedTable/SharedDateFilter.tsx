import { useState } from "react";
import { CalendarIcon, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SHARED_TABLE_DATE_FILTERS } from "@/lib/dashboardDateFilters";
import { cn } from "@/lib/utils";
import { CustomRangeFields } from "./date-filter/CustomRangeFields";
import { selectionLabel } from "./date-filter/sharedDateRange";
import type { SharedDateSelection } from "./useSharedTableData";

type Props = {
  value: SharedDateSelection;
  onChange: (value: SharedDateSelection) => void;
};

/** The share link's report window: the shared presets or a custom range. */
export function SharedDateFilter({ value, onChange }: Props) {
  const [customOpen, setCustomOpen] = useState(false);
  const [start, setStart] = useState<Date | undefined>(value.customStart);
  const [end, setEnd] = useState<Date | undefined>(value.customEnd);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="gap-2 min-w-[180px] justify-between"
        >
          <CalendarIcon className="h-4 w-4" />
          <span>{selectionLabel(value)}</span>
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 bg-background z-[100]">
        {SHARED_TABLE_DATE_FILTERS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange({ filter: option.value })}
            className={cn(
              "cursor-pointer",
              value.filter === option.value && "bg-accent font-medium",
            )}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <Popover open={customOpen} onOpenChange={setCustomOpen}>
            <PopoverTrigger asChild>
              <button className="w-full text-right px-2 py-1.5 text-sm hover:bg-accent rounded-sm cursor-pointer">
                טווח מותאם אישית...
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0 z-[100] bg-background"
              align="start"
              side="bottom"
            >
              <CustomRangeFields
                start={start}
                end={end}
                onStart={setStart}
                onEnd={setEnd}
                onCancel={() => setCustomOpen(false)}
                onApply={() => {
                  onChange({
                    filter: "custom",
                    customStart: start,
                    customEnd: end,
                  });
                  setCustomOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
