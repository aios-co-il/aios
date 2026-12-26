import type { Tables, TablesUpdate } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/**
 * Whether a scheduled run was cancelled between the dispatcher's claim and this start. A run that
 * already started (run_count above 0) finishes its later steps, and a user may still run a
 * switched-off task by hand.
 */
export function cancelledBeforeStart(
  callerKind: "user" | "service",
  task: Pick<Tables<"agent_tasks">, "enabled" | "run_count">,
): boolean {
  return callerKind === "service" && task.enabled === false && !task.run_count;
}

/** Puts a cancelled task back to pending, so it holds none of its tenant's running slots. */
export async function releaseCancelledTask(
  supabase: DbClient,
  taskId: string,
): Promise<void> {
  const { error } = await supabase
    .from("agent_tasks")
    .update({ status: "pending" } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId)
    .eq("enabled", false);
  if (error) {
    throw error;
  }
}
