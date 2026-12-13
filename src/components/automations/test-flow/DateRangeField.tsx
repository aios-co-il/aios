import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { DateRange } from "./types";

interface DayPopoverProps {
  date: Date | undefined;
  placeholder: string;
  onSelect: (date: Date | undefined) => void;
}

/** One end of the custom range: a button that opens a day picker. */
function DayPopover({ date, placeholder, onSelect }: DayPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "flex-1 justify-start text-right",
            !date && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="h-4 w-4 ml-2" />
          {date ? format(date, "dd/MM/yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={onSelect}
          className="p-3 pointer-events-auto"
        />
      </PopoverContent>
    </Popover>
  );
}

interface DateRangeFieldProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  customFrom: Date | undefined;
  onCustomFromChange: (date: Date | undefined) => void;
  customTo: Date | undefined;
  onCustomToChange: (date: Date | undefined) => void;
}

/** Today, yesterday, last week or a custom from/to range. */
export function DateRangeField(props: DateRangeFieldProps) {
  return (
    <div className="space-y-2">
      <Label>טווח תאריכים:</Label>
      <Tabs
        value={props.dateRange}
        onValueChange={(v) => props.onDateRangeChange(v as DateRange)}
      >
        <TabsList className="w-full grid grid-cols-4">
          <TabsTrigger value="today">היום</TabsTrigger>
          <TabsTrigger value="yesterday">אתמול</TabsTrigger>
          <TabsTrigger value="last_week">שבוע אחרון</TabsTrigger>
          <TabsTrigger value="custom">טווח מותאם</TabsTrigger>
        </TabsList>
      </Tabs>

      {props.dateRange === "custom" && (
        <div className="flex gap-2 items-center">
          <DayPopover
            date={props.customFrom}
            placeholder="מתאריך"
            onSelect={props.onCustomFromChange}
          />
          <span className="text-sm text-muted-foreground">עד</span>
          <DayPopover
            date={props.customTo}
            placeholder="עד תאריך"
            onSelect={props.onCustomToChange}
          />
        </div>
      )}
    </div>
  );
}
