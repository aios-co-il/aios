// The job's progress: counters carried between runs, the last 50 results,
// and the remaining/conflict counts read after each lead.

/** One lead's line in the job's results. */
export interface SyncResult {
  leadId: string;
  leadName: string;
  success: boolean;
  subscriberId?: string;
  error?: string;
  skipped?: boolean;
}

/** The counters a run continues from. */
export type Progress = {
  processedTotal: number;
  failedTotal: number;
  conflictsTotal: number;
  totalLeads: number;
  allResults: Array<SyncResult>;
};

/** The progress saved on the job, keeping its last 50 results. */
export function savedProgress(job: any): Progress {
  return {
    processedTotal: (job.progress as any)?.processed || 0,
    failedTotal: (job.progress as any)?.failed || 0,
    conflictsTotal: (job.progress as any)?.conflicts || 0,
    totalLeads: (job.progress as any)?.total || 0,
    allResults: ((job.progress as any)?.results || []).slice(-50),
  };
}

/** Leads of the tenant still without a subscriber, with a phone. */
export async function countRemaining(supabase: any, tenantId: string) {
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null);
  return count;
}

/** Saves the counters, fresh counts and results on the job; returns the remaining count. */
export async function saveProgress(
  supabase: any,
  job: { id: string; tenantId: string },
  progress: Progress,
) {
  const remainingCount = await countRemaining(supabase, job.tenantId);
  const { count: conflictCount } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", job.tenantId)
    .eq("manychat_subscriber_id", "SYNC_CONFLICT");

  await supabase
    .from("sync_jobs")
    .update({
      progress: {
        processed: progress.processedTotal,
        failed: progress.failedTotal,
        remaining: remainingCount || 0,
        conflicts: conflictCount || 0,
        total: progress.totalLeads,
        results: progress.allResults,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", job.id);
  return remainingCount;
}
