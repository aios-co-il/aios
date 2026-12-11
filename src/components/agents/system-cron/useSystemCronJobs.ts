import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { CronJob } from "./cronJob";

/**
 * The system cron jobs (refreshed every 30s) and the writes on them: switch
 * on/off, save a schedule, run now. `onSaved` runs after a saved schedule.
 */
export function useSystemCronJobs(onSaved: () => void) {
  const qc = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const jobsQuery = useQuery({
    queryKey: ["system-cron-jobs"],
    queryFn: listJobs,
    refetchInterval: 30000,
  });

  /** Refetch the list after a write. */
  function invalidate() {
    qc.invalidateQueries({ queryKey: ["system-cron-jobs", tenantId] });
  }

  const toggleActive = useMutation({
    mutationFn: ({ jobid, active }: { jobid: number; active: boolean }) =>
      updateJob({ jobid, schedule: undefined, active }),
    onSuccess: () => {
      toast.success("הסטטוס עודכן");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "שגיאה"),
  });

  const saveJob = useMutation({
    mutationFn: updateJob,
    onSuccess: () => {
      toast.success("הג'וב עודכן");
      invalidate();
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message || "שגיאה"),
  });

  const runNow = useMutation({
    mutationFn: runJobNow,
    onSuccess: () => {
      toast.success("הג'וב הופעל");
      setTimeout(invalidate, 2000);
    },
    onError: (e: Error) => toast.error(e.message || "שגיאה בהפעלה"),
  });

  return { jobsQuery, toggleActive, saveJob, runNow };
}

/** Read every system cron job (super admin only; others get an error). */
async function listJobs() {
  const { data, error } = await supabase.rpc("list_system_cron_jobs");
  if (error) {
    throw error;
  }
  return (data as Array<CronJob>) || [];
}

/** Change a job's schedule (undefined keeps it) and active flag. */
async function updateJob(payload: {
  jobid: number;
  schedule: string | undefined;
  active: boolean;
}) {
  const { error } = await supabase.rpc("update_system_cron_job", {
    p_jobid: payload.jobid,
    p_schedule: payload.schedule,
    p_active: payload.active,
  });
  if (error) {
    throw error;
  }
}

/** Start one run of the job now. */
async function runJobNow(jobid: number) {
  const { error } = await supabase.rpc("run_system_cron_job_now", {
    p_jobid: jobid,
  });
  if (error) {
    throw error;
  }
}
