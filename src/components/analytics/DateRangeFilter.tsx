import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CalendarIcon, ChevronDown } from "lucide-react";
import { startOfDay, endOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import { CustomRangePicker } from "./date-range/CustomRangePicker";
import {
  getComparisonRange,
  getDateRangeFromPreset,
  presets,
  selectedLabel,
  type DatePreset,
  type DateRange,
} from "./date-range/ranges";

export type { DatePreset, DateRange };
export { getDateRangeFromPreset, getComparisonRange };

interface DateRangeFilterProps {
  onRangeChange: (range: DateRange, comparisonRange?: DateRange) => void;
  onCompareChange?: (enabled: boolean) => void;
  showComparison?: boolean;
}

/** Preset menu, custom range and compare-to-previous switch. */
export function DateRangeFilter({
  onRangeChange,
  onCompareChange,
  showComparison = true,
}: DateRangeFilterProps) {
  const [selectedPreset, setSelectedPreset] = useState<DatePreset>("7_days");
  const [customStart, setCustomStart] = useState<Date>();
  const [customEnd, setCustomEnd] = useState<Date>();
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [isCustomOpen, setIsCustomOpen] = useState(false);

  /** Selects a preset and reports its range. */
  function handlePresetClick(preset: DatePreset) {
    setSelectedPreset(preset);
    const range = getDateRangeFromPreset(preset);
    const comparisonRange = compareEnabled
      ? getComparisonRange(range)
      : undefined;
    onRangeChange(range, comparisonRange);
  }

  /** Applies the two picked days as the custom range. */
  function handleCustomApply() {
    if (!customStart || !customEnd) {
      return;
    }

    setSelectedPreset("custom");
    setIsCustomOpen(false);

    const range = { start: startOfDay(customStart), end: endOfDay(customEnd) };
    const comparisonRange = compareEnabled
      ? getComparisonRange(range)
      : undefined;
    onRangeChange(range, comparisonRange);
  }

  /** Turns comparison on or off and reports the range again. */
  function handleCompareToggle(enabled: boolean) {
    setCompareEnabled(enabled);
    onCompareChange?.(enabled);

    // Re-trigger range change with comparison
    const range =
      selectedPreset === "custom" && customStart && customEnd
        ? { start: startOfDay(customStart), end: endOfDay(customEnd) }
        : getDateRangeFromPreset(selectedPreset);

    const comparisonRange = enabled ? getComparisonRange(range) : undefined;
    onRangeChange(range, comparisonRange);
  }

  return (
    <div className="flex items-center gap-3" dir="rtl">
      {/* Dropdown for all presets */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="gap-2 min-w-[160px] justify-between"
          >
            <CalendarIcon className="h-4 w-4" />
            <span>{selectedLabel(selectedPreset, customStart, customEnd)}</span>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48 bg-background z-50">
          {presets.map((preset) => (
            <DropdownMenuItem
              key={preset.key}
              onClick={() => handlePresetClick(preset.key)}
              className={cn(
                "cursor-pointer",
                selectedPreset === preset.key && "bg-accent font-medium",
              )}
            >
              {preset.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <CustomRangePicker
              open={isCustomOpen}
              onOpenChange={setIsCustomOpen}
              customStart={customStart}
              customEnd={customEnd}
              onStartChange={setCustomStart}
              onEndChange={setCustomEnd}
              onApply={handleCustomApply}
            />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Comparison toggle */}
      {showComparison && (
        <div className="flex items-center gap-2">
          <Switch
            id="compare"
            checked={compareEnabled}
            onCheckedChange={handleCompareToggle}
          />
          <Label
            htmlFor="compare"
            className="text-sm cursor-pointer whitespace-nowrap"
          >
            השווה לתקופה קודמת
          </Label>
        </div>
      )}
    </div>
  );
}
