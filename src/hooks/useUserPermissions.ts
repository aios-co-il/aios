import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { evaluateModulePermission } from "./evaluateModulePermission";
import { fetchFinanceAccess } from "./fetchFinanceAccess";
import { useCurrentTenant } from "./useCurrentTenant";
import type { ModulePermission } from "./user-permission-modules";
import { useUserRole } from "./useUserRole";

export type { ModulePermission } from "./user-permission-modules";

export function useUserPermissions() {
  const {
    isOwner,
    isSuperAdmin,
    isCampaigner,
    isTeamManager,
    isAgencyOwner,
    userId,
  } = useUserRole();
  const { tenantId } = useCurrentTenant();
  const hasManagementAccess = isOwner || isTeamManager || isAgencyOwner;

  const {
    data: permissionsData,
    isPending: permissionsPending,
    isFetching: permissionsFetching,
    isError: permissionsError,
    isFetchedAfterMount: permissionsFetchedAfterMount,
  } = useQuery({
    queryKey: ["user-permissions", userId, tenantId],
    queryFn: async () => {
      if (!userId || !tenantId) {
        return { tenantId, permissions: null, hasAnyPermissions: false };
      }

      const { data, error } = await supabase
        .from("user_permissions")
        .select("module, can_access")
        .eq("user_id", userId)
        .eq("tenant_id", tenantId);

      if (error) {
        console.error("Error fetching permissions:", error);
        throw error;
      }

      const permissionsMap: Record<string, boolean> = {};
      data?.forEach((perm) => {
        permissionsMap[perm.module] = perm.can_access;
      });

      return {
        tenantId,
        permissions: permissionsMap,
        hasAnyPermissions: !!data && data.length > 0,
      };
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    placeholderData: (previous) =>
      previous?.tenantId === tenantId ? previous : undefined,
  });

  const isLoading = !userId || permissionsPending;

  const hasPermission = (module: ModulePermission): boolean => {
    if (isLoading) {
      return false;
    }
    if (isSuperAdmin) {
      return true;
    }

    const { permissions, hasAnyPermissions } = permissionsData || {
      permissions: null,
      hasAnyPermissions: false,
    };

    return evaluateModulePermission(module, {
      isCampaigner,
      hasManagementAccess,
      permissions,
      hasAnyPermissions,
    });
  };

  const { data: financeAccess, isPending: financeAccessPending } = useQuery({
    queryKey: ["finance-access", userId, tenantId],
    queryFn: userId ? () => fetchFinanceAccess(userId) : skipToken,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  const canViewFinance = (): boolean => financeAccess?.read === true;

  const canEditFinance = (): boolean => financeAccess?.write === true;

  return {
    hasPermission,
    canViewFinance,
    canEditFinance,
    financeAccessReady: !financeAccessPending,
    isLoading,
    isFetching: permissionsFetching,
    isError: permissionsError,
    isReady: permissionsData !== undefined,
    isFetchedAfterMount: permissionsFetchedAfterMount,
    isSuperAdmin,
    isOwner,
  };
}
