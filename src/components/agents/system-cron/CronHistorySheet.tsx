import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getCronMeta } from "@/lib/cronJobsCatalog";
import type { CronJob } from "./cronJob";
import { CronHistoryList } from "./CronHistoryList";

/** The side sheet with a job's recent runs. */
export function CronHistorySheet({
  job,
  onClose,
  embedded,
}: {
  job: CronJob | null;
  onClose: () => void;
  embedded: boolean;
}) {
  return (
    <Sheet open={!!job} onOpenChange={(o) => !o && onClose()}>
      {/* Always opens on the right (RTL app; stacks over a right-side host panel). */}
      <SheetContent
        side="right"
        className={
          embedded ? "w-full sm:max-w-lg flex flex-col" : "w-full sm:max-w-lg"
        }
        dir="rtl"
      >
        <SheetHeader>
          <SheetTitle>
            היסטוריה — {job && getCronMeta(job.jobname).label}
          </SheetTitle>
        </SheetHeader>
        {job && <CronHistoryList jobid={job.jobid} embedded={embedded} />}
      </SheetContent>
    </Sheet>
  );
}
