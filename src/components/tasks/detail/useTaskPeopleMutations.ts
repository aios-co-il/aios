import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { notifyTaskCollaboratorAdded } from "@/lib/notifyTaskPeers";
import {
  formatTaskCollaboratorInsertError,
  resolveTaskCollaboratorTenantId,
} from "@/lib/taskCollaborators";

import { requireTask, type TaskDetailTask } from "./taskDetailModel";

interface PeopleContext {
  task: TaskDetailTask | null;
  tenantId: string | null | undefined;
  userId: string | undefined;
  userCampaignerId: string | null | undefined;
}

/** Adding and removing collaborators and changing the assignee, saved at once. */
export function useTaskPeopleMutations({
  task,
  tenantId,
  userId,
  userCampaignerId,
}: PeopleContext) {
  const queryClient = useQueryClient();

  const addCollaborator = useMutation({
    mutationFn: async (campaignerId: string) => {
      const collabTenantId = resolveTaskCollaboratorTenantId(
        requireTask(task).tenant_id,
        tenantId,
      );
      if (!collabTenantId) {
        throw new Error("חסר מזהה ארגון למשימה");
      }
      const { error } = await supabase.from("task_collaborators").insert({
        task_id: requireTask(task).id,
        campaigner_id: campaignerId,
        tenant_id: collabTenantId,
        added_by: userId,
      });
      if (error) {
        throw error;
      }
      if (campaignerId !== userCampaignerId) {
        void notifyTaskCollaboratorAdded({
          tenantId,
          taskId: requireTask(task).id,
          campaignerId,
          addedByUserId: userId,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["task-collaborators", task?.id],
      });
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.success("איש צוות נוסף למשימה");
    },
    onError: (error: Error) => {
      toast.error(
        formatTaskCollaboratorInsertError(
          error.message || "שגיאה בהוספת איש צוות",
        ),
      );
    },
  });

  const removeCollaborator = useMutation({
    mutationFn: async (collaboratorId: string) => {
      const { error } = await supabase
        .from("task_collaborators")
        .delete()
        .eq("id", collaboratorId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["task-collaborators", task?.id],
      });
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.success("איש צוות הוסר מהמשימה");
    },
    onError: () => {
      toast.error("שגיאה בהסרת איש צוות");
    },
  });

  const persistAssignedCampaigner = useMutation({
    mutationFn: async (campaignerId: string | null) => {
      const { error } = await supabase
        .from("tasks")
        .update({ campaigner_id: campaignerId })
        .eq("id", requireTask(task).id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["campaigner-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["client-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["lead-tasks"] });
    },
    onError: () => {
      toast.error("שגיאה בשיוך קמפיינר");
    },
  });

  return { addCollaborator, removeCollaborator, persistAssignedCampaigner };
}
