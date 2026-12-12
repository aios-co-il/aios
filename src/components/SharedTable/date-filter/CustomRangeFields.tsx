import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { earliestStart, latestEnd } from "./sharedDateRange";

interface CustomRangeFieldsProps {
  start: Date | undefined;
  end: Date | undefined;
  onStart: (day: Date | undefined) => void;
  onEnd: (day: Date | undefined) => void;
  onCancel: () => void;
  onApply: () => void;
}

/**
 * The custom range's two calendars, each limited to past days and to a
 * window public-table accepts, with cancel and apply.
 */
export function CustomRangeFields({
  start,
  end,
  onStart,
  onEnd,
  onCancel,
  onApply,
}: CustomRangeFieldsProps) {
  return (
    <div className="p-3 space-y-3">
      <div className="flex gap-3">
        <div className="space-y-1">
          <Label className="text-xs">מתאריך</Label>
          <Calendar
            mode="single"
            selected={start}
            onSelect={onStart}
            disabled={(date) =>
              date > new Date() ||
              (!!end && (date > end || date < earliestStart(end)))
            }
            initialFocus
            className="p-3 pointer-events-auto"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">עד תאריך</Label>
          <Calendar
            mode="single"
            selected={end}
            onSelect={onEnd}
            disabled={(date) =>
              date > new Date() ||
              (!!start && (date < start || date > latestEnd(start)))
            }
            className="p-3 pointer-events-auto"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>
          ביטול
        </Button>
        <Button size="sm" disabled={!start || !end} onClick={onApply}>
          החל
        </Button>
      </div>
    </div>
  );
}
