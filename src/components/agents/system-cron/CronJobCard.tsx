import { Badge } from "@/components/ui/badge";
import { getCronMeta, describeCronExpression } from "@/lib/cronJobsCatalog";
import { CronSendsBadge } from "@/components/carmen-command/tasks/CronSendsBadge";
import type { CronJob } from "./cronJob";
import { CronJobLastRun } from "./CronJobLastRun";
import { CronJobActions, type CronJobActionsProps } from "./CronJobActions";

/** One job: what it does, its schedule, last run and the actions on it. */
export function CronJobCard(props: CronJobActionsProps) {
  const { job } = props;
  const meta = getCronMeta(job.jobname);
  const isFail = job.last_status === "failed";

  return (
    <div
      className={`bg-white rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow ${!job.active ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="text-2xl shrink-0">{meta.icon}</div>
          <div className="min-w-0 flex-1">
            <CronJobTitle job={job} label={meta.label} />
            <p className="text-xs text-muted-foreground mt-1">
              {meta.description}
            </p>
            <div className="mt-1">
              <CronSendsBadge meta={meta} />
            </div>
            <p className="text-[10px] text-muted-foreground/70 mt-1 font-mono truncate">
              {job.jobname}
            </p>

            <CronJobLastRun job={job} />

            {isFail && job.last_return_message && (
              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-[10px] text-red-800 font-mono line-clamp-2">
                {job.last_return_message}
              </div>
            )}
          </div>
        </div>

        <CronJobActions {...props} />
      </div>
    </div>
  );
}

/** The job's name with its schedule and an "off" badge. */
function CronJobTitle({ job, label }: { job: CronJob; label: string }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <h3 className="font-semibold text-sm truncate">{label}</h3>
      <Badge
        variant="outline"
        className="text-[10px] bg-purple-50 text-purple-700 border-purple-200"
      >
        {describeCronExpression(job.schedule)}
      </Badge>
      {!job.active && (
        <Badge
          variant="outline"
          className="text-[10px] bg-gray-100 text-gray-600"
        >
          כבוי
        </Badge>
      )}
    </div>
  );
}
