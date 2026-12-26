import { getErrorMessage } from "../_shared/errors/error-message.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Tables } from "../_shared/database.types.ts";
import { advanceDangerLane } from "../_shared/subagent.ts";

// When a dangerous batch subtask reaches a terminal state, advance its tenant's
// serial lane so the next queued dangerous subtask runs. Best-effort.
export async function maybeAdvanceLane(
  supabase: SupabaseClient,
  task: Pick<Tables<"agent_tasks">, "batch_id" | "is_dangerous" | "tenant_id">,
) {
  try {
    if (task?.batch_id && task?.is_dangerous) {
      await advanceDangerLane(supabase, task.tenant_id);
    }
  } catch (e) {
    console.error(
      "[run-agent-task] advanceDangerLane failed:",
      getErrorMessage(e),
    );
  }
}
