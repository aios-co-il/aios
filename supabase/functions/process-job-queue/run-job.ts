// Runs one claimed job by its type: automations go to trigger-automation,
// integration and heavy jobs to the function their payload names.
import { callFunction } from "./call-function.ts";
import type { JobOutcome, QueueContext, QueueJob } from "./types.ts";

const NO_FUNCTION: JobOutcome = {
  success: false,
  error: "No function_name in payload",
};

async function runAutomation(
  ctx: QueueContext,
  job: QueueJob,
): Promise<JobOutcome> {
  const res = await callFunction(ctx, "trigger-automation", job.payload);
  const result = await res.json();
  const success = res.ok && result.success !== false;
  return {
    success,
    error: success ? null : result.error || `HTTP ${res.status}`,
  };
}

/** An integration call, recorded for the provider's circuit breaker. */
async function runIntegration(
  ctx: QueueContext,
  job: QueueJob,
): Promise<JobOutcome> {
  const functionName = job.payload?.function_name;
  if (!functionName) {
    return NO_FUNCTION;
  }
  const res = await callFunction(ctx, functionName, job.payload!.data || {});
  const success = res.ok;
  const error = success
    ? null
    : `HTTP ${res.status}: ${await res.text().catch(() => "")}`;
  await ctx.supabase.rpc("record_integration_result", {
    p_tenant_id: job.tenant_id,
    p_provider: job.job_type.replace("integration_", ""),
    p_success: success,
  });
  return { success, error };
}

async function runHeavy(ctx: QueueContext, job: QueueJob): Promise<JobOutcome> {
  const functionName = job.payload?.function_name;
  if (!functionName) {
    return NO_FUNCTION;
  }
  const res = await callFunction(ctx, functionName, job.payload!.data || {});
  return { success: res.ok, error: res.ok ? null : `HTTP ${res.status}` };
}

/** Runs the job; an unknown type fails without a call. */
export async function runJob(
  ctx: QueueContext,
  job: QueueJob,
): Promise<JobOutcome> {
  switch (job.job_type) {
    case "automation":
      return await runAutomation(ctx, job);
    case "integration_manychat":
    case "integration_greenapi":
    case "integration_facebook":
      return await runIntegration(ctx, job);
    case "heavy_import":
    case "heavy_export":
    case "heavy_sync":
      return await runHeavy(ctx, job);
    default:
      return { success: false, error: `Unknown job type: ${job.job_type}` };
  }
}
