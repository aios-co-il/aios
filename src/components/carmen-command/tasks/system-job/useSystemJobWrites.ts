import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { carmenTasksKey } from "../../useCarmenTasks";

/** Turns a failed call into the text its toast shows. */
function errorText(error: unknown) {
  const message =
    error && typeof error === "object" && "message" in error
      ? error.message
      : undefined;
  return message != null ? String(message) : String(error);
}

/** Saves a system cron job's schedule and runs it on demand. */
export function useSystemJobWrites({
  tenantId,
  jobid,
  onSaved,
}: {
  tenantId: string | null;
  jobid: number;
  onSaved: () => void;
}) {
  const qc = useQueryClient();

  /** Refreshes the job lists that show this job. */
  function invalidate() {
    qc.invalidateQueries({ queryKey: ["system-cron-jobs"] });
    qc.invalidateQueries({ queryKey: carmenTasksKey(tenantId) });
  }

  const save = useMutation({
    mutationFn: async (input: {
      valid: boolean;
      schedule: string;
      active: boolean;
    }) => {
      if (!input.valid) {
        throw new Error("תזמון לא תקין");
      }
      const { error } = await supabase.rpc("update_system_cron_job", {
        p_jobid: jobid,
        p_schedule: input.schedule,
        p_active: input.active,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      invalidate();
      toast.success("נשמר");
      onSaved();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const runNow = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("run_system_cron_job_now", {
        p_jobid: jobid,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("הופעל");
      setTimeout(invalidate, 2000);
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return { save, runNow };
}
