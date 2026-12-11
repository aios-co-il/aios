import { toast } from "sonner";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { GanttChip } from "./GanttChip";

/** What a gantt entry can do. */
export interface EntryActions {
  setApproval: (
    entry: SeoGeoCalendarEntry,
    status: "pending" | "approved",
  ) => Promise<void>;
  generateEntry: (entryId: string) => Promise<void>;
  publishDue: (entryId?: string) => Promise<void>;
  onPreview: (entry: SeoGeoCalendarEntry) => void;
}

/** A gantt chip wired to the studio's actions; failures show as toasts. */
export function EntryChip({
  entry,
  compact,
  actions,
}: {
  entry: SeoGeoCalendarEntry;
  compact: boolean;
  actions: EntryActions;
}) {
  return (
    <GanttChip
      entry={entry}
      compact={compact}
      onApprove={() => actions.setApproval(entry, "approved")}
      onRevoke={() => actions.setApproval(entry, "pending")}
      onGenerate={() =>
        actions.generateEntry(entry.id).catch((e) => toast.error(e.message))
      }
      onPreview={() => actions.onPreview(entry)}
      onPublish={() =>
        actions.publishDue(entry.id).catch((e) => toast.error(e.message))
      }
    />
  );
}
