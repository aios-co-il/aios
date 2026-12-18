/**
 * The checklist's writes: add at the end, toggle done with an optimistic
 * update and rollback, and delete. Each refreshes the task's list.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { checklistKey, type ChecklistItem } from "./useChecklistItems";

type Input = {
  taskId: string;
  tenantId: string;
  itemCount: number;
  onAdded: () => void;
};

async function check(query: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await query;
  if (error) {
    throw error;
  }
}

/** The add, toggle and remove mutations for `taskId`. */
export function useChecklistMutations(input: Input) {
  const { taskId, tenantId, itemCount } = input;
  const queryClient = useQueryClient();
  function table() {
    return supabase.from("task_checklist_items");
  }
  function invalidate(): void {
    queryClient.invalidateQueries({ queryKey: checklistKey(taskId) });
  }

  const addItem = useMutation({
    mutationFn: (title: string) =>
      check(
        table().insert({
          task_id: taskId,
          tenant_id: tenantId,
          title,
          sort_order: itemCount,
        }),
      ),
    onSuccess: () => {
      input.onAdded();
      invalidate();
    },
    onError: () => toast.error("שגיאה בהוספת תת-משימה"),
  });

  const toggleItem = useMutation({
    mutationFn: ({ id, isDone }: { id: string; isDone: boolean }) =>
      check(
        table()
          .update({ is_done: isDone, updated_at: new Date().toISOString() })
          .eq("id", id),
      ),
    onMutate: async ({ id, isDone }) => {
      await queryClient.cancelQueries({ queryKey: checklistKey(taskId) });
      const previous = queryClient.getQueryData<Array<ChecklistItem>>(
        checklistKey(taskId),
      );
      queryClient.setQueryData<Array<ChecklistItem>>(
        checklistKey(taskId),
        (old = []) =>
          old.map((item) =>
            item.id === id ? { ...item, is_done: isDone } : item,
          ),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(checklistKey(taskId), context.previous);
      }
      toast.error("שגיאה בעדכון תת-משימה");
    },
    onSettled: invalidate,
  });

  const removeItem = useMutation({
    mutationFn: (id: string) => check(table().delete().eq("id", id)),
    onSuccess: invalidate,
    onError: () => toast.error("שגיאה במחיקת תת-משימה"),
  });

  return { addItem, toggleItem, removeItem };
}
