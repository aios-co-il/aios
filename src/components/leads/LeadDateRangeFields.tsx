import { format } from "date-fns";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  LEAD_DATE_FIELD_LABELS,
  type LeadDateField,
  type LeadDateRange,
} from "@/lib/leadDateRange";

const DATE_FIELDS: Array<LeadDateField> = ["created_at", "follow_up_date"];

/** The filter fields the date range changes, as the dialog stores them. */
export interface LeadDateRangeChange {
  dateField?: LeadDateField;
  startDate?: Date | undefined;
  endDate?: Date | undefined;
}

/** The leads filter's date range: which lead date, from day and to day. */
export function LeadDateRangeFields({
  range,
  onChange,
}: {
  range: LeadDateRange;
  onChange: (change: LeadDateRangeChange) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>טווח תאריכים</Label>
        <LeadDateFieldToggle
          value={range.field}
          onChange={(dateField) => onChange({ dateField })}
        />
      </div>
      <div className="flex gap-3">
        <DayPicker
          value={range.start}
          placeholder="מתאריך"
          onSelect={(startDate) => onChange({ startDate })}
        />
        <DayPicker
          value={range.end}
          placeholder="עד תאריך"
          onSelect={(endDate) => onChange({ endDate })}
        />
        {(range.start || range.end) && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              onChange({ startDate: undefined, endDate: undefined })
            }
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

/** Picks which lead date the range applies to. */
function LeadDateFieldToggle({
  value,
  onChange,
}: {
  value: LeadDateField;
  onChange: (field: LeadDateField) => void;
}) {
  return (
    <div className="flex rounded-md border p-0.5" role="radiogroup">
      {DATE_FIELDS.map((field) => (
        <button
          key={field}
          type="button"
          role="radio"
          aria-checked={value === field}
          className={cn(
            "rounded-sm px-3 py-1 text-xs",
            value === field
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent",
          )}
          onClick={() => onChange(field)}
        >
          {LEAD_DATE_FIELD_LABELS[field]}
        </button>
      ))}
    </div>
  );
}

/** One day of the range, picked from a calendar popover. */
function DayPicker({
  value,
  placeholder,
  onSelect,
}: {
  value: Date | undefined;
  placeholder: string;
  onSelect: (date: Date | undefined) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "flex-1 justify-start text-right font-normal",
            !value && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="ml-2 h-4 w-4" />
          {value ? format(value, "dd/MM/yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={onSelect}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
