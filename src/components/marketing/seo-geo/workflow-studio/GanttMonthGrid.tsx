import { format, isSameDay } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { cn } from "@/lib/utils";
import { EntryChip, type EntryActions } from "./EntryChip";

/** The month as a seven-column calendar, for large screens. */
export function GanttMonthGrid({
  days,
  byDay,
  actions,
}: {
  days: Array<Date>;
  byDay: Map<string, Array<SeoGeoCalendarEntry>>;
  actions: EntryActions;
}) {
  return (
    <ScrollArea className="hidden flex-1 lg:block">
      <div className="grid min-w-[640px] grid-cols-7 gap-1 p-3">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayEntries = byDay.get(key) ?? [];
          return (
            <div
              key={key}
              className={cn(
                "min-h-24 rounded-lg border p-1",
                isSameDay(day, new Date()) &&
                  "border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20",
              )}
            >
              <div className="text-[10px] font-medium text-muted-foreground">
                {format(day, "d")}
              </div>
              <div className="mt-1 space-y-1">
                {dayEntries.map((entry) => (
                  <EntryChip
                    key={entry.id}
                    entry={entry}
                    compact
                    actions={actions}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
