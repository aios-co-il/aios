import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

import type { Task } from "../taskTypes";

interface AssignmentLookups {
  clientsList:
    Array<{ id: string; name: string; agency_id: string | null }> | undefined;
  campaignersList: Array<{ id: string; full_name: string }> | undefined;
}

/** Changing a task's client or campaigner inline, shown at once. */
export function useTaskAssignmentMutations(
  tenantId: string | null | undefined,
  { clientsList, campaignersList }: AssignmentLookups,
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>,
) {
  const queryClient = useQueryClient();

  /** Applies `patch` to the cached task lists and the board's local copy. */
  async function patchTasks(patch: (t: Task) => Task) {
    await queryClient.cancelQueries({ queryKey: ["tasks"] });
    queryClient.setQueriesData<Array<Task>>({ queryKey: ["tasks"] }, (old) => {
      if (!Array.isArray(old)) {
        return old;
      }
      return old.map(patch);
    });
    // Also update local tasks state since rendering reads from it
    setLocalTasks((prev) => prev.map(patch));
  }

  const updateTaskClient = useMutation({
    mutationFn: async ({
      taskId,
      clientId,
    }: {
      taskId: string;
      clientId: string | null;
    }) => {
      // Re-stamp the agency with the new client's, so the task follows its
      // client instead of staying under the agency it was created in.
      const clientAgencyId = clientId
        ? (clientsList?.find((client) => client.id === clientId)?.agency_id ??
          null)
        : null;
      const update: { client_id: string | null; agency_id?: string } = {
        client_id: clientId,
      };
      if (clientAgencyId) {
        update.agency_id = clientAgencyId;
      }

      const { error } = await supabase
        .from("tasks")
        .update(update)
        .eq("id", taskId);
      if (error) {
        throw error;
      }
    },
    onMutate: async ({ taskId, clientId }) => {
      const client = clientsList?.find((c) => c.id === clientId) ?? null;
      await patchTasks((t) =>
        t?.id === taskId
          ? {
              ...t,
              client_id: clientId,
              agency_id: client?.agency_id ?? t.agency_id,
              clients: client
                ? { name: client.name, agency_id: client.agency_id }
                : null,
            }
          : t,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.success("הלקוח עודכן");
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.error("שגיאה בעדכון הלקוח");
    },
  });

  const updateTaskCampaigner = useMutation({
    mutationFn: async ({
      taskId,
      campaignerId,
    }: {
      taskId: string;
      campaignerId: string | null;
    }) => {
      const { error } = await supabase
        .from("tasks")
        .update({ campaigner_id: campaignerId })
        .eq("id", taskId);
      if (error) {
        throw error;
      }
    },
    onMutate: async ({ taskId, campaignerId }) => {
      const campaignerName =
        campaignersList?.find((c) => c.id === campaignerId)?.full_name ?? null;
      await patchTasks((t) =>
        t?.id === taskId
          ? {
              ...t,
              campaigner_id: campaignerId,
              campaigners: campaignerName
                ? { full_name: campaignerName }
                : null,
            }
          : t,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.success("הקמפיינר עודכן");
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.error("שגיאה בעדכון הקמפיינר");
    },
  });

  return { updateTaskClient, updateTaskCampaigner };
}
