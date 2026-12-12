// The sync_jobs row a run works on: read it, its status, and mark it running.

// A running job with no heartbeat for 60s is taken as stale and may be resumed.
const RUNNING_STALE_AFTER_MS = 60_000;

/** The job row, or null when there is none. */
export async function loadJob(supabase: any, jobId: string) {
  const { data: job, error: jobError } = await supabase
    .from("sync_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  return jobError || !job ? null : job;
}

/** The job's current status (it may have been stopped meanwhile). */
export async function readJobStatus(supabase: any, jobId: string) {
  const { data } = await supabase
    .from("sync_jobs")
    .select("status")
    .eq("id", jobId)
    .single();
  return data?.status;
}

/** Whether another runner is active: running, with a heartbeat in the last minute. */
export function isFreshRunning(job: any): boolean {
  const jobUpdatedAt = job.updated_at ? new Date(job.updated_at).getTime() : 0;
  const nowMs = Date.now();
  return (
    job.status === "running" &&
    jobUpdatedAt > 0 &&
    nowMs - jobUpdatedAt < RUNNING_STALE_AFTER_MS
  );
}

/** Marks the job running: a pending job gets started_at, a stale one a fresh heartbeat. */
export async function markRunning(supabase: any, job: any, jobId: string) {
  if (job.status === "pending") {
    await supabase
      .from("sync_jobs")
      .update({
        status: "running",
        started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobId);
  } else {
    await keepRunning(supabase, jobId);
  }
}

/** Keeps the job running with a fresh heartbeat, so the UI shows it alive. */
export async function keepRunning(supabase: any, jobId: string) {
  await supabase
    .from("sync_jobs")
    .update({ status: "running", updated_at: new Date().toISOString() })
    .eq("id", jobId);
}
