// One claimed job end to end: the circuit breaker for integration jobs, the
// run, and complete_job with its outcome (also when the run throws).
import { runJob } from "./run-job.ts";
import type { QueueContext, QueueJob } from "./types.ts";

/** Whether an integration job's provider is cut off by its circuit breaker. */
async function circuitOpen(ctx: QueueContext, job: QueueJob): Promise<boolean> {
  if (!job.job_type.startsWith("integration_")) {
    return false;
  }
  const provider =
    job.payload?.provider || job.job_type.replace("integration_", "");
  const { data: circuitOk } = await ctx.supabase.rpc("check_circuit_breaker", {
    p_tenant_id: job.tenant_id,
    p_provider: provider,
  });
  return !circuitOk;
}

async function complete(
  ctx: QueueContext,
  job: QueueJob,
  success: boolean,
  error: string | null,
): Promise<void> {
  await ctx.supabase.rpc("complete_job", {
    p_job_id: job.id,
    p_success: success,
    p_error: error,
  });
}

/** Processes the job and returns its line in the answer's results. */
export async function processJob(
  ctx: QueueContext,
  job: QueueJob,
): Promise<Record<string, unknown>> {
  try {
    if (await circuitOpen(ctx, job)) {
      await complete(ctx, job, false, "Circuit breaker open");
      return { job_id: job.id, status: "circuit_open" };
    }
    const { success, error } = await runJob(ctx, job);
    await complete(ctx, job, success, error);
    return { job_id: job.id, type: job.job_type, success, error };
  } catch (jobError) {
    const message = (jobError as Error).message;
    console.error(`Error processing job ${job.id}:`, jobError);
    await complete(ctx, job, false, message || "Unknown error");
    return {
      job_id: job.id,
      type: job.job_type,
      success: false,
      error: message,
    };
  }
}
