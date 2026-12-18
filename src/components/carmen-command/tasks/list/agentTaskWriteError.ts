import { RECURRING_DEDUPE_INDEX } from "../../../../../supabase/functions/_shared/agent-task-dedupe-index.ts";

export const DUPLICATE_ACTIVE_TASK_MESSAGE = "כבר קיימת משימה פעילה זהה";

/** The error to show for a failed agent_tasks write: a clear message when it would duplicate an enabled recurring task. */
export function agentTaskWriteError(error: {
  code?: string;
  message?: string;
}): unknown {
  if (
    error.code === "23505" &&
    (error.message ?? "").includes(RECURRING_DEDUPE_INDEX)
  ) {
    return new Error(DUPLICATE_ACTIVE_TASK_MESSAGE);
  }
  return error;
}
