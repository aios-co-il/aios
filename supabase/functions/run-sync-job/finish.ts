// The end of a run: stop if the user stopped the job, start the next run if
// leads remain, else mark the job completed.
import { keepRunning, readJobStatus } from "./job.ts";
import type { Progress } from "./batch/progress.ts";
import { countRemaining } from "./batch/progress.ts";
import { json } from "./respond.ts";

/** Where the job is, for the run's response. */
export async function finishRun(
  supabase: any,
  job: { id: string; tenantId: string },
  progress: Progress,
  service: { url: string; key: string },
): Promise<Response> {
  const { processedTotal, failedTotal } = progress;
  const status = await readJobStatus(supabase, job.id);
  if (status === "stopped" || status === "failed") {
    return json({
      success: true,
      message: "Job stopped by user",
      processed: processedTotal,
      failed: failedTotal,
    });
  }

  const remainingAfter = await countRemaining(supabase, job.tenantId);
  if (remainingAfter && remainingAfter > 0) {
    await keepRunning(supabase, job.id);
    triggerNextRun(service, job.id);
    return json({
      success: true,
      message: "Continuing in background",
      processed: processedTotal,
      failed: failedTotal,
      remaining: remainingAfter,
    });
  }

  await supabase
    .from("sync_jobs")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", job.id);
  return json({
    success: true,
    processed: processedTotal,
    failed: failedTotal,
    conflicts: progress.conflictsTotal,
  });
}

/** Starts the next run with the service key, without waiting for it. */
function triggerNextRun(service: { url: string; key: string }, jobId: string) {
  fetch(`${service.url}/functions/v1/run-sync-job`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${service.key}`,
    },
    body: JSON.stringify({ jobId }),
  }).catch((err) => {
    console.error("Failed to trigger next run-sync-job:", err);
  });
}
