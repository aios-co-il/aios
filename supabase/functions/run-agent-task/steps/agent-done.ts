import type { TablesUpdate } from "../../_shared/database.types.ts";
import { readAgentExecution } from "../checkpoint-fields.ts";
import { maybeAdvanceLane } from "../lane.ts";
import { sendTaskOutput } from "../notify/send-output.ts";
import { selfInvoke } from "../self-invoke.ts";
import { preservedNotify, respond, type TaskRun } from "../task-run.ts";

/** Saves the run; continues the task in a new invocation or completes and reports it. */
export async function agentRunDone(
  run: TaskRun,
  response: Response,
  commandText: string,
  elapsed: number,
): Promise<Response> {
  const { supabase, task, taskId, checkpoint, runCount } = run;
  const result = readAgentExecution(await response.json());
  console.log(
    `[run-agent-task] run-ai-agent completed in ${elapsed}ms, tools: ${result.tools_used?.length || 0}`,
  );

  const newTotalToolCalls =
    (checkpoint.total_tool_calls || 0) + (result.tools_used?.length || 0);
  const output = result.output || "";
  const isIncomplete = looksIncomplete(output, result);

  // Preserve `notify` so every per-run update keeps it.
  const notify = preservedNotify(run);
  const savedResult = task.result;
  const storedNotify =
    notify ||
    (savedResult !== null &&
    typeof savedResult === "object" &&
    "notify" in savedResult
      ? savedResult.notify
      : null);
  const updatedCheckpoint = {
    conversation_history: [
      ...(checkpoint.conversation_history || []),
      { role: "user", content: commandText },
      { role: "assistant", content: output },
    ],
    total_tool_calls: newTotalToolCalls,
    tool_log: [...(checkpoint.tool_log || []), ...(result.tool_log || [])],
    run_count: runCount,
    last_output: output,
    execution_time_ms: elapsed,
    ...(storedNotify ? { notify: storedNotify } : {}),
  };

  if (isIncomplete && runCount < 10) {
    // Save checkpoint and self-invoke to continue
    console.log(
      `[run-agent-task] Task ${taskId} incomplete after run ${runCount}, self-invoking...`,
    );
    await supabase
      .from("agent_tasks")
      .update({
        status: "running",
        result: updatedCheckpoint,
      } satisfies TablesUpdate<"agent_tasks">)
      .eq("id", taskId);
    await selfInvoke(taskId);
    return respond({
      success: true,
      message: `Run ${runCount} complete, continuing...`,
      tools_used: newTotalToolCalls,
    });
  }

  console.log(
    `[run-agent-task] Task ${taskId} COMPLETED after ${runCount} runs, ${newTotalToolCalls} tool calls`,
  );
  await supabase
    .from("agent_tasks")
    .update({
      status: "completed",
      result: {
        ...updatedCheckpoint,
        final_output: output,
        completed: true,
      },
      completed_at: new Date().toISOString(),
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);

  // Serial lane: let the next queued dangerous subtask run.
  await maybeAdvanceLane(supabase, task);
  if (notify && notify.surface === "whatsapp") {
    await sendTaskOutput(run, notify, output);
  }

  return respond({
    success: true,
    output: output,
    total_runs: runCount,
    total_tool_calls: newTotalToolCalls,
  });
}

/** Whether the AI output says the work is not finished yet. */
function looksIncomplete(
  output: string,
  result: ReturnType<typeof readAgentExecution>,
): boolean {
  return (
    output.includes("הופסקה") ||
    output.includes("לא הספקתי") ||
    output.includes("ממשיכה") ||
    output.includes("נותרו עוד") ||
    ((result.tools_used?.length ?? 0) >= 20 &&
      !output.includes("סיימתי") &&
      !output.includes("הושלם"))
  );
}
