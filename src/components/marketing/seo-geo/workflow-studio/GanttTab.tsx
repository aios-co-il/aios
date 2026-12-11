import { addMonths, format, subMonths } from "date-fns";
import { he } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { type EntryActions } from "./EntryChip";
import { GanttMobileList } from "./GanttMobileList";
import { GanttMonthGrid } from "./GanttMonthGrid";

/** The content gantt: one month, as a list on small screens and a calendar on large ones. */
export function GanttTab({
  month,
  setMonth,
  loadingEntries,
  monthEntries,
  days,
  byDay,
  actions,
}: {
  month: Date;
  setMonth: (month: Date) => void;
  loadingEntries: boolean;
  monthEntries: Array<SeoGeoCalendarEntry>;
  days: Array<Date>;
  byDay: Map<string, Array<SeoGeoCalendarEntry>>;
  actions: EntryActions;
}) {
  return (
    <TabsContent value="gantt" className="mt-0 flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMonth(subMonths(month, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <span className="text-sm font-bold">
          {format(month, "MMMM yyyy", { locale: he })}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>
      {loadingEntries ? (
        <Loader2 className="m-auto animate-spin" />
      ) : (
        <>
          <GanttMobileList monthEntries={monthEntries} actions={actions} />
          <GanttMonthGrid days={days} byDay={byDay} actions={actions} />
        </>
      )}
    </TabsContent>
  );
}
