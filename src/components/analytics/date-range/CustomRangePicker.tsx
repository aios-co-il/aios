import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type CustomRangePickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customStart: Date | undefined;
  customEnd: Date | undefined;
  onStartChange: (date: Date | undefined) => void;
  onEndChange: (date: Date | undefined) => void;
  onApply: () => void;
};

/** Menu entry that opens two calendars for a custom from/to range. */
export function CustomRangePicker({
  open,
  onOpenChange,
  customStart,
  customEnd,
  onStartChange,
  onEndChange,
  onApply,
}: CustomRangePickerProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button className="w-full text-right px-2 py-1.5 text-sm hover:bg-accent rounded-sm cursor-pointer">
          טווח מותאם אישית...
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0 z-50 bg-background"
        align="start"
        side="left"
      >
        <div className="p-3 space-y-3">
          <div className="flex gap-3">
            <div className="space-y-1">
              <Label className="text-xs">מתאריך</Label>
              <Calendar
                mode="single"
                selected={customStart}
                onSelect={onStartChange}
                disabled={(date) =>
                  date > new Date() || Boolean(customEnd && date > customEnd)
                }
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">עד תאריך</Label>
              <Calendar
                mode="single"
                selected={customEnd}
                onSelect={onEndChange}
                disabled={(date) =>
                  date > new Date() ||
                  Boolean(customStart && date < customStart)
                }
                className={cn("p-3 pointer-events-auto")}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              ביטול
            </Button>
            <Button
              size="sm"
              onClick={onApply}
              disabled={!customStart || !customEnd}
            >
              החל
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
