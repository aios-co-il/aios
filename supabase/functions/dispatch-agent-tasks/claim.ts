import type { Json, Tables } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/**
 * Takes a due one-time task for this tick. No row comes back when another tick took it, or when
 * it was cancelled after this tick read it.
 */
export async function claimOneTimeTask(
  supabase: DbClient,
  taskId: string,
  nowIso: string,
) {
  return await supabase
    .from("agent_tasks")
    .update({ last_run: nowIso, status: "running" })
    .eq("id", taskId)
    .eq("enabled", true)
    .is("last_run", null)
    .select("id")
    .maybeSingle();
}

/**
 * Takes one occurrence of a recurring task and moves it to its next slot, with a fresh retry
 * budget. The next_run that was read guards against overlapping ticks, and `enabled` against a
 * task that was cancelled after this tick read it.
 */
export async function claimRecurringTask(
  supabase: DbClient,
  task: Pick<Tables<"agent_tasks">, "id" | "next_run">,
  occurrence: { nowIso: string; nextRun: string | null; result: Json },
) {
  return await supabase
    .from("agent_tasks")
    .update({
      status: "running",
      last_run: occurrence.nowIso,
      next_run: occurrence.nextRun,
      run_count: 0,
      started_at: occurrence.nowIso,
      completed_at: null,
      result: occurrence.result,
    })
    .eq("id", task.id)
    .eq("enabled", true)
    .filter("next_run", "eq", task.next_run)
    .select("id")
    .maybeSingle();
}
