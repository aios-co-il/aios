import type { TablesUpdate } from "@/integrations/supabase/types";
import type { GoalRow } from "./goalOptions";

/** The editor's fields of a goal. */
export type GoalForm = {
  title: string;
  brief: string;
  criteria: string;
  status: string;
  priority: string;
  autonomous: boolean;
};

/**
 * The update for a saved goal. Columns the row lacks (older goals without
 * the engine) stay out of the patch.
 */
export function goalPatch(goal: GoalRow | null | undefined, form: GoalForm) {
  const patch: TablesUpdate<"goals"> = {
    title: form.title.trim(),
    description: form.brief || null,
    completion_criteria: form.criteria || null,
    status: form.status,
    priority: form.priority,
  };
  if (goal && "objective" in goal) {
    patch.objective = form.brief || null;
  }
  if (goal && "autonomous_mode" in goal) {
    patch.autonomous_mode = form.autonomous;
    // Turning the engine on schedules the next iteration from now.
    if (form.autonomous && !goal.autonomous_mode) {
      patch.next_run_at = new Date().toISOString();
    }
  }
  return patch;
}
