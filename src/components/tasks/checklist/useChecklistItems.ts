/** A task's checklist items, by sort order then creation. */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ChecklistItem = {
  id: string;
  title: string;
  is_done: boolean;
  sort_order: number;
};

/** The cache key every checklist query and write of `taskId` shares. */
export function checklistKey(taskId: string) {
  return ["task-checklist", taskId];
}

/** Reads `taskId`'s items; nothing while there is no task. */
export function useChecklistItems(taskId: string) {
  const { data: items = [], isLoading } = useQuery({
    queryKey: checklistKey(taskId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_checklist_items")
        .select("id, title, is_done, sort_order")
        .eq("task_id", taskId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) {
        throw error;
      }
      return (data || []) as Array<ChecklistItem>;
    },
    enabled: Boolean(taskId),
  });
  return { items, isLoading };
}
