import type { CronJobMeta } from "@/lib/cronJobsCatalog";
import { CronSendsBadge } from "../CronSendsBadge";

/** Name, description, what it sends and the raw pg_cron name of a job. */
export function SystemJobHeader({
  jobname,
  meta,
}: {
  jobname: string;
  meta: CronJobMeta | null;
}) {
  return (
    <div>
      <p className="text-base font-medium">
        {meta?.icon} {meta?.label ?? jobname}
      </p>
      {meta?.description && (
        <p className="text-sm text-muted-foreground">{meta.description}</p>
      )}
      {meta && (
        <div className="mt-1 space-y-1">
          <CronSendsBadge meta={meta} />
          {meta.sendsNote && (
            <p className="text-xs text-muted-foreground">{meta.sendsNote}</p>
          )}
        </div>
      )}
      <p className="mt-1 font-mono text-[11px] text-muted-foreground" dir="ltr">
        {jobname}
      </p>
    </div>
  );
}
