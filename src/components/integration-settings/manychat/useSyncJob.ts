import { useEffect, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toSyncJob, type SyncJob } from "./syncJobTypes";

/** Read the tenant's latest ManyChat sync job. */
async function fetchLatestJob(tenantId: string) {
  const { data, error } = await supabase
    .from("sync_jobs")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("job_type", "manychat_sync")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? toSyncJob(data) : null;
}

/** The latest sync job, kept current by the realtime feed of sync_jobs. */
export function useSyncJob(
  tenantId: string | null | undefined,
  isActive: boolean,
) {
  const [currentJob, setCurrentJob] = useState<SyncJob | null>(null);
  const { data: activeJob, refetch } = useQuery({
    queryKey: ["sync-job", tenantId],
    queryFn: tenantId && isActive ? () => fetchLatestJob(tenantId) : skipToken,
  });

  useEffect(() => {
    if (activeJob) {
      setCurrentJob(activeJob);
    }
  }, [activeJob]);

  useEffect(() => {
    if (!tenantId) {
      return;
    }
    const channel = supabase
      .channel(`sync-jobs-${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sync_jobs",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.new) {
            const job = toSyncJob(payload.new);
            if (job) {
              setCurrentJob(job);
            }
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId]);

  return { currentJob, refetchJob: refetch };
}
