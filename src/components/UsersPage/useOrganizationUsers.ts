import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { UserRole } from "@/hooks/useUserRole";
import type { ManagedUser } from "./userListTypes";

/** A member row with the agencies their team cards work for. */
export interface OrganizationUser extends ManagedUser {
  role: UserRole | undefined;
  agency_ids: Array<string>;
}

/**
 * Members of the organization with their roles and agencies, keeping only
 * agencies the organization can see.
 */
export function useOrganizationUsers(
  tenantId: string | null | undefined,
  agencies: Array<{ id: string }>,
) {
  const { data: users, isLoading } = useQuery({
    queryKey: ["users-with-roles", tenantId],
    queryFn: () => (tenantId ? fetchTenantUsers(tenantId) : []),
  });

  const tenantAgencyIdSet = new Set(agencies.map((a) => a.id));
  const organizationUsers = (users || []).map((user) => ({
    ...user,
    agency_ids: user.agency_ids.filter((id) => tenantAgencyIdSet.has(id)),
  }));

  return { organizationUsers, isLoading };
}

/**
 * Strict tenant isolation: only users explicitly in tenant_users for this org.
 * Cross-tenant staff (shared agencies) appear in team/clients/tasks — not here.
 */
async function fetchTenantUsers(
  tenantId: string,
): Promise<Array<OrganizationUser>> {
  const { data: tenantUsers, error: tenantUsersError } = await supabase
    .from("tenant_users")
    .select("user_id")
    .eq("tenant_id", tenantId);

  if (tenantUsersError) {
    throw tenantUsersError;
  }

  const tenantUserIdsArr = (tenantUsers || []).map((tu) => tu.user_id);
  if (tenantUserIdsArr.length === 0) {
    return [];
  }

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select(
      `
          id, 
          email, 
          full_name, 
          status, 
          campaigner_id, 
          sales_person_id, 
          campaigners!profiles_campaigner_id_fkey(full_name), 
          sales_people!profiles_sales_person_id_fkey(full_name)
        `,
    )
    .in("id", tenantUserIdsArr);

  if (profilesError) {
    throw profilesError;
  }

  const { data: userRoles, error: rolesError } = await supabase
    .from("user_roles")
    .select("user_id, role, tenant_id")
    .eq("tenant_id", tenantId);

  if (rolesError) {
    throw rolesError;
  }

  const { data: campaignerAgencies } = await supabase
    .from("campaigner_agencies")
    .select("campaigner_id, agency_id");

  const { data: salesPersonAgencies } = await supabase
    .from("sales_person_agencies")
    .select("sales_person_id, agency_id");

  return profiles.map((profile) => {
    const userRoleRecords = (userRoles || []).filter(
      (r) => r.user_id === profile.id,
    );
    const roles = [...new Set(userRoleRecords.map((r) => r.role as UserRole))];

    const userAgencyIds: Array<string> = [];
    if (profile.campaigner_id) {
      const campaignerAgencyIds =
        campaignerAgencies
          ?.filter((ca) => ca.campaigner_id === profile.campaigner_id)
          .map((ca) => ca.agency_id) || [];
      userAgencyIds.push(...campaignerAgencyIds);
    }
    if (profile.sales_person_id) {
      const salesAgencyIds =
        salesPersonAgencies
          ?.filter((spa) => spa.sales_person_id === profile.sales_person_id)
          .map((spa) => spa.agency_id) || [];
      userAgencyIds.push(...salesAgencyIds);
    }

    return {
      ...profile,
      roles,
      role: roles[0],
      campaigner_name: profile.campaigners?.full_name,
      sales_person_name: profile.sales_people?.full_name,
      agency_ids: [...new Set(userAgencyIds)],
    };
  });
}
