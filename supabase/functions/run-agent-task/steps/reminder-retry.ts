import { requeueForRetry, respond, type TaskRun } from "../task-run.ts";

/** Runs of one reminder before it is given up, so a dead line is not retried every minute. */
const MAX_RUNS = 5;

/** Another run in a minute, up to MAX_RUNS; a repeating reminder waits for its next time. */
export async function retryOrGiveUp(
  run: TaskRun,
  reason: string,
): Promise<Response> {
  return run.runCount < MAX_RUNS
    ? await requeueForRetry(run, reason)
    : await giveUp(run, reason);
}

/** Ends the run as failed with the reason on the task; a repeating reminder tries at its next time. */
export async function giveUp(run: TaskRun, reason: string): Promise<Response> {
  console.error(`[run-agent-task] reminder ${run.taskId}: ${reason}`);
  const { error } = await run.supabase
    .from("agent_tasks")
    .update({
      status: "failed",
      completed_at: new Date().toISOString(),
      result: { ...run.checkpoint, error: reason, run_count: run.runCount },
    })
    .eq("id", run.taskId)
    .eq("tenant_id", run.task.tenant_id);
  if (error) {
    console.error(
      `[run-agent-task] reminder ${run.taskId} not marked failed: ${error.message}`,
    );
  }
  return respond({ success: false, error: reason }, 422);
}
