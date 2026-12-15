import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CustomRangePicker, type GaCustomRange } from "./GaCustomRangePicker";
import { GA_DATE_PRESET_OPTIONS } from "./gaDatePresetOptions";
import type { GaDatePreset, GaDateRange } from "./gaDatePreset";

export type { GaCustomRange } from "./GaCustomRangePicker";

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
