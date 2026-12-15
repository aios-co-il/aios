import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { UserRole } from "@/hooks/useUserRole";
import { syncProfileToTeamMember } from "@/hooks/useSyncProfileTeamMember";

/** Row edits: add or remove a role, and link a user to a team card. */
export function useUserRoleMutations(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();

  /** Refetches the member list after a row edit. */
  async function refreshUsers() {
    await queryClient.invalidateQueries({
      queryKey: ["users-with-roles", tenantId],
    });
    await queryClient.refetchQueries({
      queryKey: ["users-with-roles", tenantId],
    });
  }

  const addRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      manageUserRole(tenantId, userId, role, "add"),
    onSuccess: async () => {
      await refreshUsers();
      toast.success("התפקיד נוסף בהצלחה");
    },
    onError: (error: Error) => {
      toast.error("שגיאה בהוספת תפקיד: " + error.message);
    },
  });

  const removeRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      manageUserRole(tenantId, userId, role, "remove"),
    onSuccess: async () => {
      await refreshUsers();
      toast.success("התפקיד הוסר בהצלחה");
    },
    onError: (error: Error) => {
      toast.error("שגיאה בהסרת תפקיד: " + error.message);
    },
  });

  const updateCampaignerMutation = useMutation({
    mutationFn: ({
      userId,
      campaignerId,
    }: {
      userId: string;
      campaignerId: string | null;
    }) => linkTeamCard(userId, "campaigner_id", campaignerId),
    onSuccess: async () => {
      await refreshUsers();
      toast.success("קמפיינר עודכן בהצלחה");
    },
    onError: (error: Error) => {
      toast.error("שגיאה בעדכון קמפיינר: " + error.message);
    },
  });

  const updateSalesPersonMutation = useMutation({
    mutationFn: ({
      userId,
      salesPersonId,
    }: {
      userId: string;
      salesPersonId: string | null;
    }) => linkTeamCard(userId, "sales_person_id", salesPersonId),
    onSuccess: async () => {
      await refreshUsers();
      toast.success("איש מכירות עודכן בהצלחה");
    },
    onError: (error: Error) => {
      toast.error("שגיאה בעדכון איש מכירות: " + error.message);
    },
  });

  return {
    addRole: addRoleMutation.mutate,
    removeRole: removeRoleMutation.mutate,
    setCampaigner: updateCampaignerMutation.mutate,
    setSalesPerson: updateSalesPersonMutation.mutate,
  };
}

/** Adds or removes one role of a user in the organization through manage-user-roles. */
async function manageUserRole(
  tenantId: string | null | undefined,
  userId: string,
  role: UserRole,
  action: "add" | "remove",
) {
  if (!tenantId) {
    throw new Error("No tenant selected");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("No active session");
  }

  const { data, error } = await supabase.functions.invoke("manage-user-roles", {
    body: { userId, role, tenantId, action },
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) {
    throw error;
  }
  if (!data.success) {
    throw new Error(data.error);
  }
  return data;
}

/** Links the user's profile to a team card and syncs the card when one is set. */
async function linkTeamCard(
  userId: string,
  column: "campaigner_id" | "sales_person_id",
  cardId: string | null,
) {
  const link =
    column === "campaigner_id"
      ? { campaigner_id: cardId }
      : { sales_person_id: cardId };
  const { error } = await supabase
    .from("profiles")
    .update(link)
    .eq("id", userId);

  if (error) {
    throw error;
  }

  if (cardId) {
    await syncProfileToTeamMember(userId);
  }
}
