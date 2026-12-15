import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { notifyTaskUpdateAdded } from "@/lib/notifyTaskPeers";

import { requireTask } from "./taskDetailModel";

/** The update composer: its text and the mutation that posts it. */
export function useAddTaskUpdate(
  taskId: string | undefined,
  tenantId: string | null | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  const [newUpdate, setNewUpdate] = useState("");

  const addUpdate = useMutation({
    mutationFn: async () => {
      if (!userId) {
        throw new Error("User not authenticated");
      }
      const { error } = await supabase.from("task_updates").insert({
        task_id: requireTask(taskId ?? null),
        content: newUpdate,
        user_id: userId,
      });
      if (error) {
        throw error;
      }
      void notifyTaskUpdateAdded({
        tenantId,
        taskId: requireTask(taskId ?? null),
        userId,
        updateContent: newUpdate,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-updates", taskId] });
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      setNewUpdate("");
      toast.success("עדכון נוסף");
    },
    onError: (error: Error) => {
      console.error("Error adding task update:", error);
      toast.error("שגיאה בהוספת עדכון: " + (error?.message || ""));
    },
  });

  return { newUpdate, setNewUpdate, addUpdate };
}
