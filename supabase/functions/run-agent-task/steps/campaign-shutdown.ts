import type { TablesUpdate } from "../../_shared/database.types.ts";
import { getErrorMessage } from "../../_shared/errors/error-message.ts";
import type { extractCampaignShutdownJob } from "../../_shared/client-campaign-shutdown.ts";
import { runClientCampaignShutdownJob } from "../../_shared/client-campaign-shutdown-runner.ts";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "../config.ts";
import { maybeAdvanceLane } from "../lane.ts";
import { requeueForRetry, respond, type TaskRun } from "../task-run.ts";

type ShutdownJob = NonNullable<ReturnType<typeof extractCampaignShutdownJob>>;

/** Deterministic client campaign verify/shutdown (e.g. daily 20:30 Binat job). */
export async function runCampaignShutdown(
  run: TaskRun,
  shutdownJob: ShutdownJob,
): Promise<Response> {
  const { supabase, task, taskId, checkpoint, runCount } = run;
  try {
    const outcome = await runClientCampaignShutdownJob(supabase, {
      tenantId: task.tenant_id,
      job: shutdownJob,
      supabaseUrl: SUPABASE_URL,
      serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    });
    if (shutdownJob.notify_david !== false) {
      await supabase
        .rpc("claude_notify_david", {
          p_message: outcome.report,
          p_tenant: task.tenant_id,
        })
        .then(
          () => {},
          (e: unknown) =>
            console.error(
              "[run-agent-task] shutdown notify failed:",
              getErrorMessage(e),
            ),
        );
    }
    const completedAt = new Date().toISOString();
    await supabase
      .from("agent_tasks")
      .update({
        status: "completed",
        completed_at: completedAt,
        result: {
          ...checkpoint,
          campaign_shutdown_job: shutdownJob,
          campaign_shutdown_result: outcome,
          final_output: outcome.report,
          completed: true,
          run_count: runCount,
          notify_david_sent: shutdownJob.notify_david !== false,
        },
      } satisfies TablesUpdate<"agent_tasks">)
      .eq("id", taskId);
    await maybeAdvanceLane(supabase, task);
    return respond({
      success: true,
      deterministic: "campaign_shutdown",
      report: outcome.report,
    });
  } catch (e) {
    return await shutdownFailed(run, shutdownJob, e);
  }
}

/** Retries a failed shutdown up to 3 runs; then fails the task and tells David. */
async function shutdownFailed(
  run: TaskRun,
  shutdownJob: ShutdownJob,
  e: unknown,
): Promise<Response> {
  const { supabase, task, taskId, checkpoint, runCount } = run;
  const errMsg = getErrorMessage(e);
  console.error("[run-agent-task] campaign_shutdown failed:", errMsg);
  if (runCount < 3) {
    return await requeueForRetry(run, errMsg, {
      campaign_shutdown_job: shutdownJob,
    });
  }
  await supabase
    .from("agent_tasks")
    .update({
      status: "failed",
      completed_at: new Date().toISOString(),
      result: {
        ...checkpoint,
        error: errMsg,
        campaign_shutdown_job: shutdownJob,
      },
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);
  await supabase
    .rpc("claude_notify_david", {
      p_message: `❌ כיבוי קמפיינים מתוזמן נכשל: ${errMsg}`,
      p_tenant: task.tenant_id,
    })
    .then(
      () => {},
      () => {},
    );
  await maybeAdvanceLane(supabase, task);
  return respond({ success: false, error: errMsg }, 500);
}
