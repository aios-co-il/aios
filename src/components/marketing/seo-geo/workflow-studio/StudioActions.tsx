import { CalendarDays, Loader2, Rocket, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isEntryApproved } from "@/lib/seoGeoCalendar";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";

/** Put the plan into the gantt, write every approved entry, and publish what is ready. */
export function StudioActions({
  entries,
  hasPlan,
  planApproved,
  materialize,
  generateEntry,
  publishDue,
}: {
  entries: Array<SeoGeoCalendarEntry>;
  hasPlan: boolean;
  planApproved: boolean;
  materialize: { isPending: boolean; mutate: () => void };
  generateEntry: (entryId: string) => Promise<void>;
  publishDue: (entryId?: string) => Promise<void>;
}) {
  return (
    <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap">
      <Button
        size="sm"
        variant="outline"
        className="w-full sm:w-auto"
        disabled={!hasPlan || !planApproved || materialize.isPending}
        onClick={() => {
          if (!planApproved) {
            toast.error("אשר תוכנית תוכן בלשונית אסטרטגיה לפני הגאנט");
            return;
          }
          materialize.mutate();
        }}
      >
        {materialize.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CalendarDays className="h-3.5 w-3.5" />
        )}
        הכנס תוכנית לגאנט
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="w-full sm:w-auto"
        disabled={
          !entries.some(
            (e) =>
              isEntryApproved(e.approval_status) &&
              e.generation_status === "planned",
          )
        }
        onClick={async () => {
          const targets = entries.filter(
            (e) =>
              isEntryApproved(e.approval_status) &&
              e.generation_status === "planned",
          );
          for (const row of targets) {
            try {
              await generateEntry(row.id);
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "כתיבה נכשלה");
              break;
            }
          }
        }}
      >
        <WandSparkles className="h-3.5 w-3.5" />
        כתבי כל המאושרים
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="col-span-full w-full sm:col-span-1 sm:w-auto"
        onClick={() => publishDue()}
      >
        <Rocket className="h-3.5 w-3.5" />
        פרסם מוכנים ל-WP
      </Button>
    </div>
  );
}
