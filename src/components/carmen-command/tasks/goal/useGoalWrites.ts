import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createExecutionGoal, runGoalIteration } from "@/lib/goalExecution";
import { requireTenantId } from "@/lib/requireTenantId";
import { carmenTasksKey } from "../../useCarmenTasks";
import type { GoalRow } from "./goalOptions";
import { goalPatch, type GoalForm } from "./goalPatch";

/** Returns the signed-in user's access token for goal-execution calls. */
async function sessionToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("לא מחובר");
  }
  return session.access_token;
}

/** Turns a failed call into the text its toast shows. */
function errorText(error: unknown) {
  const message =
    error && typeof error === "object" && "message" in error
      ? error.message
      : undefined;
  return message != null ? String(message) : String(error);
}

/** Creates or saves a goal of the tenant and runs its engine on demand. */
export function useGoalWrites({
  tenantId,
  goalId,
  goal,
  onSaved,
}: {
  tenantId: string | null;
  goalId: string | null;
  goal: GoalRow | null | undefined;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const isNew = !goalId;

  /** Refreshes the task list and this goal. */
  function invalidate() {
    qc.invalidateQueries({ queryKey: carmenTasksKey(tenantId) });
    qc.invalidateQueries({ queryKey: ["carmen-goal", goalId] });
  }

  const save = useMutation({
    mutationFn: async (form: GoalForm) => {
      if (!tenantId) {
        throw new Error("אין ארגון פעיל");
      }
      if (!form.title.trim()) {
        throw new Error("חסרה כותרת");
      }
      if (!goalId) {
        const res = await createExecutionGoal(await sessionToken(), tenantId, {
          title: form.title,
          autonomous: form.autonomous,
          description: form.brief || undefined,
          objective: form.brief || undefined,
          completion_criteria: form.criteria || undefined,
        });
        return res.notice ?? null;
      }
      const { error } = await supabase
        .from("goals")
        .update(goalPatch(goal, form))
        .eq("id", goalId);
      if (error) {
        throw error;
      }
      return null;
    },
    onSuccess: (notice) => {
      invalidate();
      toast.success(
        isNew ? "היעד נוצר" : "נשמר",
        notice ? { description: notice } : undefined,
      );
      onSaved();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const iterate = useMutation({
    mutationFn: async () => {
      if (!goalId) {
        throw new Error("היעד לא נמצא.");
      }
      return runGoalIteration(
        await sessionToken(),
        requireTenantId(tenantId),
        goalId,
      );
    },
    onSuccess: () => {
      invalidate();
      toast.success("הופעלה איטרציה של מנוע היעד");
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return { save, iterate };
}
