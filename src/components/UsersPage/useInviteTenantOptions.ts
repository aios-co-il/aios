import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** An organization a member can be invited to. */
export interface TenantOption {
  id: string;
  name: string;
}

/**
 * Organizations the current user can invite to: every tenant for a super
 * admin, otherwise the user's own memberships.
 */
export function useInviteTenantOptions(
  currentUserId: string | null | undefined,
  isSuperAdmin: boolean,
) {
  const { data: tenants } = useQuery({
    queryKey: ["tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }
      return data;
    },
    enabled: isSuperAdmin,
  });

  const { data: ownerTenants } = useQuery({
    queryKey: ["owner-tenants-for-invite", currentUserId],
    queryFn: async () => {
      if (!currentUserId) {
        return [];
      }
      const { data, error } = await supabase
        .from("tenant_users")
        .select("tenant_id, tenants(id, name)")
        .eq("user_id", currentUserId);
      if (error) {
        throw error;
      }
      return (data || [])
        .map((row) => row.tenants)
        .filter((tenant): tenant is NonNullable<typeof tenant> => !!tenant);
    },
    enabled: !!currentUserId && !isSuperAdmin,
  });

  const { data: currentUserTenant } = useQuery({
    queryKey: ["current-user-tenant", currentUserId],
    queryFn: async () => {
      if (!currentUserId) {
        return null;
      }

      const { data, error } = await supabase
        .from("tenant_users")
        .select("tenant_id, tenants(name, allow_super_admin_access)")
        .eq("user_id", currentUserId)
        .maybeSingle();

      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!currentUserId && !isSuperAdmin,
  });

  const inviteTenantOptions: Array<TenantOption> = (
    isSuperAdmin ? tenants || [] : ownerTenants || []
  ).map((t) => ({ id: t.id, name: t.name }));
  const showMultiTenantInvite = inviteTenantOptions.length > 1 || isSuperAdmin;

  return {
    tenants,
    inviteTenantOptions,
    showMultiTenantInvite,
    currentUserTenantId: currentUserTenant?.tenant_id,
  };
}
