import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Functions = Database["public"]["Functions"];

/** One pg_cron job as list_system_cron_jobs returns it. */
export type SystemCronJob =
  Functions["list_system_cron_jobs"]["Returns"][number];

/** One past run of a job as get_cron_job_history returns it. */
export type SystemCronRun =
  Functions["get_cron_job_history"]["Returns"][number];

/** Loads the system cron job with this id and its last ten runs. */
export function useSystemJob(jobid: number) {
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["system-cron-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_system_cron_jobs");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });
  const job = jobs.find((j) => Number(j.jobid) === jobid) ?? null;

  const { data: history = [] } = useQuery({
    queryKey: ["cron-history", jobid],
    enabled: Number.isFinite(jobid),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_cron_job_history", {
        p_jobid: jobid,
        p_limit: 10,
      });
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });

  return { job, history, isLoading };
}
