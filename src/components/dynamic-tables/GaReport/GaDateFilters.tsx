import { format } from "date-fns";
import { he } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { GA_DATE_PRESET_OPTIONS } from "./gaDatePresetOptions";
import type { GaDatePreset, GaDateRange } from "./gaDatePreset";

/** A custom range picked in the calendar. */
export interface GaCustomRange {
  from: Date | undefined;
  to: Date | undefined;
}

/** Props for {@link GaDateFilters}. */
interface GaDateFiltersProps {
  /** The dashboard drives the period, so only its label shows. */
  usesExternalFilter: boolean;
  datePreset: GaDatePreset;
  onDatePresetChange: (preset: GaDatePreset) => void;
  customDateRange: GaCustomRange;
  onCustomDateRangeChange: (range: GaCustomRange) => void;
  showComparison: boolean;
  onShowComparisonChange: (on: boolean) => void;
  previousRange: GaDateRange;
  calendarOpen: boolean;
  onCalendarOpenChange: (open: boolean) => void;
}

/** The period picker, custom range calendar and previous-period switch. */
export function GaDateFilters(props: GaDateFiltersProps) {
  const { usesExternalFilter, datePreset, showComparison } = props;
  return (
    <div className="flex flex-wrap items-center gap-4 p-4 bg-muted/30 rounded-lg">
      <div className="flex items-center gap-2">
        <Label className="text-sm font-medium">תקופה:</Label>
        {usesExternalFilter ? (
          <Badge variant="outline" className="text-xs">
            {GA_DATE_PRESET_OPTIONS.find(
              (option) => option.value === datePreset,
            )?.label || "30 יום אחרונים"}
          </Badge>
        ) : (
          <Select
            value={datePreset}
            onValueChange={(v) => props.onDatePresetChange(v as GaDatePreset)}
          >
            <SelectTrigger className="w-full min-w-0 sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GA_DATE_PRESET_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {!usesExternalFilter && datePreset === "custom" && (
        <CustomRangePicker
          range={props.customDateRange}
          onChange={props.onCustomDateRangeChange}
          open={props.calendarOpen}
          onOpenChange={props.onCalendarOpenChange}
        />
      )}
      <div className="flex items-center gap-2">
        <Switch
          id="comparison-toggle"
          checked={showComparison}
          onCheckedChange={props.onShowComparisonChange}
        />
        <Label htmlFor="comparison-toggle" className="text-sm cursor-pointer">
          השוואה לתקופה קודמת
        </Label>
      </div>
      {showComparison && (
        <Badge variant="outline" className="text-xs">
          תקופה קודמת:{" "}
          {format(props.previousRange.start, "dd/MM", { locale: he })} -{" "}
          {format(props.previousRange.end, "dd/MM", { locale: he })}
        </Badge>
      )}
    </div>
  );
}

/** The calendar popover for a custom range; closes once both ends are set. */
function CustomRangePicker({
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
