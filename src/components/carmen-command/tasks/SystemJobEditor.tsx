import { useEffect, useMemo, useState } from "react";
import { getCronMeta } from "@/lib/cronJobsCatalog";
import { isValidCron } from "../../../../supabase/functions/_shared/cron-next.ts";
import { computeNextRun } from "../../../../supabase/functions/_shared/agent-task-schedule.ts";
import { SystemJobActions } from "./system-job/SystemJobActions";
import { SystemJobActiveSwitch } from "./system-job/SystemJobActiveSwitch";
import { SystemJobHeader } from "./system-job/SystemJobHeader";
import { SystemJobHistory } from "./system-job/SystemJobHistory";
import { SystemJobScheduleField } from "./system-job/SystemJobScheduleField";
import { useSystemJob } from "./system-job/useSystemJob";
import { useSystemJobWrites } from "./system-job/useSystemJobWrites";

/**
 * pg_cron jobs are scheduled in UTC. The editor shows and edits the raw
 * expression and previews the next run in Israel time.
 */
export function SystemJobEditor({
  tenantId,
  jobId,
  onDone,
}: {
  tenantId: string | null;
  jobId: string;
  onDone: () => void;
}) {
  const jobid = Number(jobId);
  const { job, history, isLoading } = useSystemJob(jobid);
  const meta = job ? getCronMeta(String(job.jobname)) : null;

  const [schedule, setSchedule] = useState("");
  const [active, setActive] = useState(true);
  useEffect(() => {
    if (!job) {
      return;
    }
    setSchedule(String(job.schedule ?? ""));
    setActive(Boolean(job.active));
  }, [job]);

  const valid = isValidCron(schedule);
  const next = useMemo(
    () => (valid ? computeNextRun(schedule, new Date(), "UTC") : null),
    [schedule, valid],
  );
  const { save, runNow } = useSystemJobWrites({
    tenantId,
    jobid,
    onSaved: onDone,
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">טוען…</p>;
  }
  if (!job) {
    return (
      <p className="text-sm text-muted-foreground">
        המשימה לא נמצאה, או שאין הרשאה למשימות מערכת.
      </p>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <SystemJobHeader jobname={job.jobname} meta={meta} />
      <SystemJobScheduleField
        schedule={schedule}
        onChange={setSchedule}
        valid={valid}
        next={next}
      />
      <SystemJobActiveSwitch active={active} onChange={setActive} />
      <SystemJobActions
        onSave={() => save.mutate({ valid, schedule, active })}
        saving={save.isPending}
        canSave={valid}
        onRunNow={() => runNow.mutate()}
        running={runNow.isPending}
        onCancel={onDone}
      />
      <SystemJobHistory history={history} />
    </div>
  );
}
