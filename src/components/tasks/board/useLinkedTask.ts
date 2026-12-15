import { useEffect } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

import type { Task } from "../taskTypes";
import type { ViewMode } from "./viewMode";

interface LinkedTaskHandlers {
  setSelectedTask: (task: Task) => void;
  setViewMode: (viewMode: ViewMode) => void;
  setDialogOpen: (open: boolean) => void;
}

/** Opens the task a `?task=<id>` link names in the chat view. */
export function useLinkedTask(
  linkedTaskId: string | null,
  userId: string | undefined,
  { setSelectedTask, setViewMode, setDialogOpen }: LinkedTaskHandlers,
) {
  useEffect(() => {
    if (!linkedTaskId || !userId) {
      return;
    }
    let cancelled = false;

    async function openLinkedTask(taskId: string) {
      const { data, error } = await supabase
        .from("tasks")
        .select(
          `
          *,
          clients (name, agency_id),
          campaigners (full_name),
          task_updates (count),
          task_collaborators (count)
        `,
        )
        .eq("id", taskId)
        .maybeSingle();

      if (cancelled) {
        return;
      }
      if (error || !data) {
        toast.error("המשימה לא נמצאה או שאין לך הרשאה לצפות בה");
        return;
      }
      setSelectedTask(data as Task);
      setViewMode("chat");
      setDialogOpen(false);
    }

    void openLinkedTask(linkedTaskId);
    return () => {
      cancelled = true;
    };
  }, [linkedTaskId, userId, setSelectedTask, setViewMode, setDialogOpen]);
}
