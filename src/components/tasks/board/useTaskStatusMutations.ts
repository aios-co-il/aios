import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import confetti from "canvas-confetti";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

import type { Task } from "../taskTypes";

/** Completing, reopening and deleting tasks from the board. */
export function useTaskStatusMutations(
  tenantId: string | null | undefined,
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>,
) {
  const queryClient = useQueryClient();

  const toggleComplete = useMutation({
    mutationFn: async ({
      taskId,
      completed,
    }: {
      taskId: string;
      completed: boolean;
    }) => {
      const { error } = await supabase
        .from("tasks")
        .update({ status: completed ? "done" : "open" })
        .eq("id", taskId);
      if (error) {
        throw error;
      }
      return { taskId, completed };
    },
    onMutate: async ({ taskId, completed }) => {
      // Optimistic update - עדכון מיידי של הממשק
      setLocalTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? { ...task, status: completed ? "done" : "open" }
            : task,
        ),
      );
    },
    onSuccess: ({ completed }) => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      if (completed) {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
        toast.success("כל הכבוד! המשימה הושלמה 🎉");
      }
    },
    onError: () => {
      toast.error("שגיאה בעדכון המשימה");
    },
  });

  // Deleting a task also deletes its calendar event.
  const deleteTask = useMutation({
    mutationFn: async ({
      taskId,
      googleCalendarEventId,
    }: {
      taskId: string;
      googleCalendarEventId?: string | null;
    }) => {
      const { error } = await supabase.from("tasks").delete().eq("id", taskId);
      if (error) {
        throw error;
      }

      if (googleCalendarEventId) {
        try {
          const { deleteCalendarEvent } = await import("@/lib/calendarApi");
          await deleteCalendarEvent(googleCalendarEventId, {
            tenantId: requireTenantId(tenantId),
          });
        } catch (calendarError) {
          console.warn("לא הצלחנו למחוק מיומן גוגל:", calendarError);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly", tenantId],
      });
      toast.success("המשימה נמחקה");
    },
    onError: () => {
      toast.error("שגיאה במחיקת המשימה");
    },
  });

  return { toggleComplete, deleteTask };
}
