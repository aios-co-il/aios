import { format } from "date-fns";
import { he } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";

/** A custom range picked in the calendar. */
export interface GaCustomRange {
  from: Date | undefined;
  to: Date | undefined;
}

/** The calendar popover for a custom range; closes once both ends are set. */
export function CustomRangePicker({
  range,
  onChange,
  open,
  onOpenChange,
}: {
  range: GaCustomRange;
  onChange: (range: GaCustomRange) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2">
          <CalendarIcon className="h-4 w-4" />
          {range.from && range.to ? (
            <>
              {format(range.from, "dd/MM/yyyy", { locale: he })} -{" "}
              {format(range.to, "dd/MM/yyyy", { locale: he })}
            </>
          ) : (
            "בחר תאריכים"
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
        <Calendar
          initialFocus
          mode="range"
          defaultMonth={range.from}
          selected={{ from: range.from, to: range.to }}
          onSelect={(picked) => {
            onChange({ from: picked?.from, to: picked?.to });
            if (picked?.from && picked?.to) {
              onOpenChange(false);
            }
          }}
          numberOfMonths={isMobile ? 1 : 2}
          className="pointer-events-auto"
        />
      </PopoverContent>
    </Popover>
  );
}
