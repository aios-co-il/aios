import { supabase } from "../../integrations/supabase/client";
import type { Tables } from "../../integrations/supabase/types";
import { requireTenantId } from "../../lib/requireTenantId";
import { readParallelSubtasks } from "./taskConfig";

/** Validate stored subtasks before any state write or agent dispatch. */
export async function executeAgentTask(
  task: Pick<
    Tables<"agent_tasks">,
    | "id"
    | "agent_id"
    | "title"
    | "description"
    | "task_skills"
    | "task_mode"
    | "parallel_execution"
    | "parallel_subtasks"
    | "run_count"
  >,
  tenantId: string | null,
  commandText: string,
) {
  const subtasks = task.parallel_execution
    ? readParallelSubtasks(task.parallel_subtasks)
    : [];
  const tid = requireTenantId(tenantId);
  const { error: startError } = await supabase
    .from("agent_tasks")
    .update({ status: "running", started_at: new Date().toISOString() })
    .eq("id", task.id)
    .eq("tenant_id", tid);
  if (startError) {
    throw startError;
  }

  if (task.parallel_execution && subtasks.length > 0) {
    const results = await Promise.all(
      subtasks.map(async (sub) => {
        const { data, error } = await supabase.functions.invoke(
          "run-ai-agent",
          {
            body: {
              agent_id: task.agent_id,
              command_text: `=== משימה ראשית ===\n${task.title}\n${task.description || ""}\n\n=== תת-משימה נוכחית ===\n${sub.title}\n${sub.description || ""}`,
              tenant_id: tid,
              task_skills: task.task_skills,
              task_mode: task.task_mode,
              surface: "task",
            },
          },
        );
        if (error) {
          throw error;
        }

        return { subtask: sub.title, result: data };
      }),
    );
    const { error: completionError } = await supabase
      .from("agent_tasks")
      .update({
        status: "completed",
        result: {
          output: results
            .map((r) => `**${r.subtask}**\n${r.result?.output || ""}`)
            .join("\n\n"),
          parallel_results: results,
        },
        completed_at: new Date().toISOString(),
        last_run: new Date().toISOString(),
        run_count: (task.run_count || 0) + 1,
      })
      .eq("id", task.id)
      .eq("tenant_id", tid);
    if (completionError) {
      throw completionError;
    }

    return results;
  }

  const { data, error } = await supabase.functions.invoke("run-ai-agent", {
    body: {
      agent_id: task.agent_id,
      command_text: commandText,
      tenant_id: tid,
      task_skills: task.task_skills,
      task_mode: task.task_mode,
      surface: "task",
    },
  });
  if (error) {
    throw error;
  }

  const { error: completionError } = await supabase
    .from("agent_tasks")
    .update({
      status: data?.success ? "completed" : "failed",
      result: data,
      completed_at: new Date().toISOString(),
      last_run: new Date().toISOString(),
      run_count: (task.run_count || 0) + 1,
    })
    .eq("id", task.id)
    .eq("tenant_id", tid);
  if (completionError) {
    throw completionError;
  }

  return data;
}
