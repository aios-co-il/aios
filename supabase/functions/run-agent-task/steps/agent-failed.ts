import type { TablesUpdate } from "../../_shared/database.types.ts";
import { maybeSendBatchReport } from "../batch/send.ts";
import { maybeAdvanceLane } from "../lane.ts";
import { selfInvoke } from "../self-invoke.ts";
import { preservedNotify, respond, type TaskRun } from "../task-run.ts";

/** run-ai-agent failed: retry up to 5 runs, then fail the task (and still report its batch). */
export async function agentRunFailed(
  run: TaskRun,
  response: Response,
): Promise<Response> {
  const { supabase, task, taskId, checkpoint, runCount } = run;
  const errText = await response.text();
  console.error(
    `[run-agent-task] run-ai-agent failed: ${response.status}`,
    errText.substring(0, 500),
  );

  // Check if we should retry
  if (runCount < 5) {
    await supabase
      .from("agent_tasks")
      .update({
        status: "pending",
        result: {
          ...checkpoint,
          last_error: errText.substring(0, 500),
          run_count: runCount,
        },
      } satisfies TablesUpdate<"agent_tasks">)
      .eq("id", taskId);

    // Self-invoke to retry after a delay
    await selfInvoke(taskId);
    return respond({ success: true, message: "Retrying..." });
  }

  await supabase
    .from("agent_tasks")
    .update({
      status: "failed",
      result: { error: errText.substring(0, 1000), run_count: runCount },
      completed_at: new Date().toISOString(),
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);

  await maybeAdvanceLane(supabase, task);
  // If this failed subtask was the LAST of a delegate_parallel batch, still
  // send the aggregated report (notify target survives on task.result/checkpoint).
  await maybeSendBatchReport(supabase, task, preservedNotify(run));
  return respond({ success: false, error: "Max retries exceeded" }, 500);
}
