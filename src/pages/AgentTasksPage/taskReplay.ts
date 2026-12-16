import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { requireTenantId } from "@/lib/requireTenantId";
import { readTaskResult } from "@/components/agents/tabs/tasks/taskResult";
import { readParallelSubtasks } from "./taskConfig";

/** Validate and confirm replay before replacing the previous terminal result. */
export async function resetAgentTask(
  task: Pick<
    Tables<"agent_tasks">,
    | "id"
    | "parallel_execution"
    | "parallel_subtasks"
    | "result"
    | "status"
    | "run_count"
    | "started_at"
    | "completed_at"
  >,
  tenantId: string | null,
  confirmReplay: (message: string) => boolean = window.confirm.bind(window),
) {
  if (task.parallel_execution) {
    readParallelSubtasks(task.parallel_subtasks);
  }
  const tid = requireTenantId(tenantId);
  const { data: current, error: readError } = await supabase
    .from("agent_tasks")
    .select("status,run_count,started_at,completed_at,result,updated_at")
    .eq("id", task.id)
    .eq("tenant_id", tid)
    .maybeSingle();
  if (readError) {
    throw readError;
  }
  if (!current) {
    throw new Error(
      "Task attempt changed before replay; reload before trying again",
    );
  }
  for (const column of [
    "status",
    "run_count",
    "started_at",
    "completed_at",
    "result",
  ] as const) {
    if (JSON.stringify(current[column]) !== JSON.stringify(task[column])) {
      throw new Error(
        "Task attempt changed before replay; reload before trying again",
      );
    }
  }
  const prior = readTaskResult(task.result).parallel_results;
  if (
    prior.some(
      (outcome) => !!outcome.error || outcome.result?.success !== false,
    ) &&
    !confirmReplay(
      "הרצה מחדש תחזור גם על תתי־משימות שהצליחו או שתוצאתן אינה ודאית. יש לבדוק את השפעות ההרצה הקודמת לפני שממשיכים. להמשיך?",
    )
  ) {
    return false;
  }
  const { data, error } = await supabase
    .from("agent_tasks")
    .update({
      status: "pending",
      result: null,
      completed_at: null,
      started_at: null,
    })
    .eq("id", task.id)
    .eq("tenant_id", tid)
    .eq("updated_at", current.updated_at)
    .select("id");
  if (error) {
    throw error;
  }

  if (!data?.length) {
    throw new Error(
      "Task attempt changed before replay; reload before trying again",
    );
  }

  return true;
}
