import { maybeAdvanceLane } from "../lane.ts";
import { findTaskAgent } from "../task-agent.ts";
import type { TaskRun } from "../task-run.ts";

/** Checks the task's agent, else an active agent of its tenant, exists; with none the task fails and this throws. */
export async function requireTaskAgent(run: TaskRun): Promise<void> {
  const { supabase, task, taskId } = run;
  // The task's own agent, else an active one, of the task's tenant only.
  const agent = await findTaskAgent(supabase, task);

  if (!agent) {
    await supabase
      .from("agent_tasks")
      .update({
        status: "failed",
        result: { error: "Agent not found" },
        completed_at: new Date().toISOString(),
      })
      .eq("id", taskId);
    await maybeAdvanceLane(supabase, task);
    throw new Error("Agent not found");
  }
}
