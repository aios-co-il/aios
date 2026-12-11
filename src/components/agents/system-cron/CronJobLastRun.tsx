import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import type { CronJob } from "./cronJob";

/** When the job last ran and how it went, with its 7-day success/fail counts. */
export function CronJobLastRun({ job }: { job: CronJob }) {
  const isOk = job.last_status === "succeeded";
  const isFail = job.last_status === "failed";

  return (
    <div className="flex items-center gap-3 mt-2 text-[11px] flex-wrap">
      {job.last_run_at ? (
        <span
          className={`flex items-center gap-1 ${isOk ? "text-green-700" : isFail ? "text-red-700" : "text-muted-foreground"}`}
        >
          {isOk ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : isFail ? (
            <XCircle className="h-3 w-3" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          הרצה אחרונה:{" "}
          {formatDistanceToNow(new Date(job.last_run_at), {
            addSuffix: true,
            locale: he,
          })}
          {job.last_duration_ms != null && ` · ${job.last_duration_ms}ms`}
        </span>
      ) : (
        <span className="text-muted-foreground">לא רץ עדיין</span>
      )}
      <span className="text-green-700">✓ {job.success_count_7d} (7 ימים)</span>
      {job.fail_count_7d > 0 && (
        <span className="text-red-700">✗ {job.fail_count_7d}</span>
      )}
    </div>
  );
}
