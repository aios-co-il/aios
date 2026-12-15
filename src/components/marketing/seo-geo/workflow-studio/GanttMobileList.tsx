import { Card } from "@/components/ui/card";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { EntryChip, type EntryActions } from "./EntryChip";

/** The month's entries as cards, for small screens. */
export function GanttMobileList({
  monthEntries,
  actions,
}: {
  monthEntries: Array<SeoGeoCalendarEntry>;
  actions: EntryActions;
}) {
  return (
    <div className="space-y-2 p-3 lg:hidden">
      {monthEntries.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          אין פריטים בחודש זה
        </p>
      ) : (
        monthEntries.map((entry) => (
          <Card key={entry.id} className="p-3">
            <div className="mb-2 text-xs font-medium text-muted-foreground">
              {entry.scheduled_date}
            </div>
            <EntryChip entry={entry} compact={false} actions={actions} />
          </Card>
        ))
      )}
    </div>
  );
}
