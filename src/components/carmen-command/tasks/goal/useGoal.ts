import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { GoalForm } from "./goalPatch";
import type { GoalRow } from "./goalOptions";

/** Loads a goal (RLS scopes it to the user's tenants) and holds its form. */
export function useGoal(goalId: string | null) {
  const { data: goal, isLoading } = useQuery({
    queryKey: ["carmen-goal", goalId],
    enabled: !!goalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("goals")
        .select("*")
        .eq("id", goalId ?? "")
        .maybeSingle();
      if (error) {
        throw error;
      }
      const row: GoalRow | null = data;
      return row;
    },
  });

  const [form, setForm] = useState<GoalForm>({
    title: "",
    brief: "",
    criteria: "",
    status: "active",
    priority: "normal",
    autonomous: true,
  });

  useEffect(() => {
    if (!goal) {
      return;
    }
    setForm({
      title: goal.title ?? "",
      brief: goal.objective ?? goal.description ?? "",
      criteria: goal.completion_criteria ?? "",
      status: goal.status ?? "active",
      priority: goal.priority ?? "normal",
      autonomous: Boolean(goal.autonomous_mode),
    });
  }, [goal]);

  /** Changes one field of the form. */
  function setField<K extends keyof GoalForm>(key: K, value: GoalForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return { goal, isLoading, form, setField };
}
