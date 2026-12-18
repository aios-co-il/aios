import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { CronJob } from "./system-cron/cronJob";
import { useSystemCronJobs } from "./system-cron/useSystemCronJobs";
import { useCronJobEdit } from "./system-cron/useCronJobEdit";
import { CronJobCard } from "./system-cron/CronJobCard";
import { CronJobEditDialog } from "./system-cron/CronJobEditDialog";
import { CronHistorySheet } from "./system-cron/CronHistorySheet";

export interface SystemCronJobsPanelProps {
  /**
   * Render inside a host panel (e.g. Carmen's screen): the history list drops
   * its fixed viewport-height and scrolls within the history sheet instead.
   */
  embedded?: boolean;
}

/** The database's scheduled jobs: switch, edit, run now and see history. */
export function SystemCronJobsPanel({
  embedded = false,
}: SystemCronJobsPanelProps = {}) {
  const edit = useCronJobEdit();
  const [historyJob, setHistoryJob] = useState<CronJob | null>(null);
  const { jobsQuery, toggleActive, saveJob, runNow } = useSystemCronJobs(
    edit.close,
  );
  const { data: jobs = [], isLoading, error } = jobsQuery;

  if (error) {
    return (
      <div className="p-6 text-center">
        <AlertTriangle className="h-10 w-10 mx-auto text-amber-500 mb-2" />
        <p className="text-sm text-muted-foreground">
          אין הרשאה לצפייה באוטומציות מערכת (super admin בלבד)
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="text-center py-12 text-muted-foreground">טוען...</div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
        <strong>אוטומציות מערכת</strong> — אלה הג'ובים המתוזמנים שרצים אוטומטית
        במסד הנתונים. ניתן להפעיל ולכבות, לערוך לוח זמנים, להפעיל ידנית ולצפות
        בהיסטוריה.
      </div>

      {jobs.map((job) => (
        <CronJobCard
          key={job.jobid}
          job={job}
          onToggle={(active) =>
            toggleActive.mutate({ jobid: job.jobid, active })
          }
          onRunNow={() => runNow.mutate(job.jobid)}
          runPending={runNow.isPending}
          running={runNow.isPending && runNow.variables === job.jobid}
          onEdit={() => edit.openEdit(job)}
          onHistory={() => setHistoryJob(job)}
        />
      ))}

      <CronJobEditDialog
        edit={edit}
        saving={saveJob.isPending}
        onSave={() =>
          edit.editing &&
          saveJob.mutate({
            jobid: edit.editing.jobid,
            schedule: edit.custom,
            active: edit.active,
          })
        }
      />

      <CronHistorySheet
        job={historyJob}
        onClose={() => setHistoryJob(null)}
        embedded={embedded}
      />
    </div>
  );
}
