import { computeNextRun } from "../../_shared/agent-task-schedule.ts";
import { requeueForRetry, respond, type TaskRun } from "../task-run.ts";

/** Runs of one reminder before it is given up, so a dead line is not retried every minute. */
const MAX_RUNS = 5;

/** How long after its time a repeating reminder is still retried, and how far apart. */
const REPEAT_WINDOW_MS = 30 * 60 * 1000;
const REPEAT_RETRY_MS = 5 * 60 * 1000;

/**
 * Another run in a minute, up to MAX_RUNS. A repeating reminder has no run count to go by, since
 * each claim starts a new one, so it runs again while its time is less than half an hour ago.
 */
export async function retryOrGiveUp(
  run: TaskRun,
  reason: string,
): Promise<Response> {
  if (run.task.schedule_type === "recurring") {
    const retryAt = repeatRetryAt(run.task, Date.now());
    return retryAt
      ? await requeueForRetry(run, reason, {}, retryAt)
      : await giveUp(run, reason);
  }
  return run.runCount < MAX_RUNS
    ? await requeueForRetry(run, reason)
    : await giveUp(run, reason);
}

/** When a repeating reminder that failed now runs again, or null once its window has passed. */
function repeatRetryAt(
  task: Pick<TaskRun["task"], "cron_expression" | "timezone">,
  now: number,
): string | null {
  const slot = computeNextRun(
    task.cron_expression,
    new Date(now - REPEAT_WINDOW_MS),
    task.timezone,
  );
  return slot && Date.parse(slot) <= now
    ? new Date(now + REPEAT_RETRY_MS).toISOString()
    : null;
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
