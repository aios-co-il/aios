import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Whether the organization lets super admins in, whether the current user
 * may change that, and the switch that changes it.
 */
export function useSuperAdminAccess(
  tenantId: string | null | undefined,
  currentUserId: string | null | undefined,
  isOwner: boolean,
) {
  const queryClient = useQueryClient();

  const { data: canManageSuperAdminAccess } = useQuery({
    queryKey: [
      "can-manage-super-admin-access",
      tenantId,
      currentUserId,
      isOwner,
    ],
    queryFn: async () => {
      if (!tenantId || !currentUserId) {
        return false;
      }
      const { data: membership, error } = await supabase
        .from("tenant_users")
        .select("role")
        .eq("user_id", currentUserId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error) {
        console.error("Error checking tenant membership:", error);
        return false;
      }
      if (!membership) {
        return false;
      }
      // Owner of tenant OR global owner with membership
      return membership.role === "owner" || isOwner;
    },
    enabled: !!tenantId && !!currentUserId,
  });

  const { data: currentTenantDetails } = useQuery({
    queryKey: ["tenant-details", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return null;
      }
      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, allow_super_admin_access")
        .eq("id", tenantId)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });

  const updateSuperAdminAccessMutation = useMutation({
    mutationFn: async ({ allowAccess }: { allowAccess: boolean }) => {
      if (!tenantId) {
        throw new Error("No tenant selected");
      }

      const { error } = await supabase
        .from("tenants")
        .update({ allow_super_admin_access: allowAccess })
        .eq("id", tenantId);

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-details", tenantId] });
      toast.success("הגדרות גישת Super Admin עודכנו בהצלחה");
    },
    onError: (error) => {
      toast.error("שגיאה בעדכון הגדרות גישה: " + error.message);
    },
  });

  return {
    canManageSuperAdminAccess,
    allowSuperAdminAccess: currentTenantDetails?.allow_super_admin_access,
    setSuperAdminAccess: (allowAccess: boolean) =>
      updateSuperAdminAccessMutation.mutate({ allowAccess }),
  };
}
