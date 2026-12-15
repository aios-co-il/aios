import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";

import type { TaskRecurrenceValue } from "../TaskRecurrenceFields";
import {
  buildRecurrencePayload,
  firstOccurrenceDate,
} from "./taskDetailPayloads";
import type { TaskDetailTask } from "./taskDetailModel";
import type { TaskDetailForm } from "./useTaskDetailForm";

/**
 * Applies a recurrence change to the form and saves it at once; a task that
 * becomes recurring moves to its first occurrence.
 */
export function useTaskRecurrence(
  task: TaskDetailTask | null,
  tenantId: string | null | undefined,
  form: TaskDetailForm,
) {
  const queryClient = useQueryClient();
  const { dueDate, dueTime } = form;

  const persistRecurrence = useMutation({
    mutationFn: async (next: TaskRecurrenceValue) => {
      if (!task?.id) {
        return;
      }
      const payload = buildRecurrencePayload(
        next,
        Boolean(task.recurrence_frequency),
        dueTime,
        dueDate,
      );
      const { error } = await supabase
        .from("tasks")
        .update(payload as TablesUpdate<"tasks">)
        .eq("id", task.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: (_data, next) => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      if (next.frequency && !task?.recurrence_frequency) {
        toast.success("המשימה הוגדרה כמשימה חוזרת");
      } else if (!next.frequency && task?.recurrence_frequency) {
        toast.success("חזרה קבועה בוטלה");
      }
    },
    onError: (error: Error) => {
      if (/recurrence_/i.test(error.message)) {
        toast.error("עמודות משימה חוזרת עדיין לא זמינות בדאטהבייס");
        return;
      }
      toast.error(`שגיאה בעדכון חזרה: ${error.message}`);
    },
  });

  return function handleRecurrenceChange(next: TaskRecurrenceValue) {
    form.setRecurrence(next);
    if (next.time) {
      form.setDueTime(next.time);
    }
    if (!task?.recurrence_frequency && next.frequency) {
      form.setDueDate(firstOccurrenceDate(next.frequency, next, dueDate));
    }
    persistRecurrence.mutate(next);
  };
}
