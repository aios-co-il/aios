import { freshOccurrenceResult } from "@functions/_shared/agent-task-schedule.ts";
import { readTaskRunResult } from "./storedAgentTask";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { When } from "./agentTaskFields";
import type { StoredAgentTaskInput } from "./agentTaskPayload";

import type { AgentTaskPayload } from "./agentTaskPayload";

/**
 * Inserts or updates the task with `payload`, then, when asked to run (or a
 * new task set to run now), resets its run state and starts it. Returns the id.
 */
export async function writeAgentTask({
  tenantId,
  taskId,
  task,
  payload,
  when,
  enabled,
  runNow,
}: {
  tenantId: string;
  taskId: string | null;
  task: StoredAgentTaskInput;
  payload: AgentTaskPayload;
  when: When;
  enabled: boolean;
  runNow: boolean | undefined;
}) {
  const isNew = !taskId;
  let id = taskId;
  if (!taskId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("agent_tasks")
      .insert({
        ...payload,
        tenant_id: tenantId,
        created_by: user?.id ?? null,
      })
      .select("id")
      .single();
    if (error) {
      throw error;
    }
    id = data.id;
  } else {
    const { error } = await supabase
      .from("agent_tasks")
      .update(payload)
      .eq("id", taskId);
    if (error) {
      throw error;
    }
  }
  if (id && enabled && (runNow || (isNew && when === "now"))) {
    if (when === "recurring" || !isNew) {
      await supabase
        .from("agent_tasks")
        .update(
          when === "recurring"
            ? {
                status: "pending",
                run_count: 0,
                result: freshOccurrenceResult(readTaskRunResult(task?.result)),
              }
            : { status: "pending" },
        )
        .eq("id", id);
    }
    fireRun(id);
  }
  return id;
}

/** Deletes the task row. */
export async function deleteAgentTask(taskId: string | null) {
  if (!taskId) {
    throw new Error("חסר מזהה משימה");
  }
  const { error } = await supabase
    .from("agent_tasks")
    .delete()
    .eq("id", taskId);
  if (error) {
    throw error;
  }
}

/** Starts `run-agent-task` without waiting; a failure shows as a toast. */
export function fireRun(taskId: string) {
  // run-agent-task can take minutes; don't block the UI on it.
  supabase.functions
    .invoke("run-agent-task", { body: { task_id: taskId } })
    .then(({ error }) => {
      if (error) {
        toast.error(`הריצה נכשלה: ${error.message}`);
      }
    })
    .catch((e) => toast.error(`הריצה נכשלה: ${e?.message ?? e}`));
}
