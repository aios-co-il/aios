// The roles, module permissions and profile of a user in a tenant. The
// profile (name, email) is read only for a member of the tenant, so a caller
// cannot look up people of other organizations; no user means an empty
// context (an internal call that names none).

import { isTenantMember } from "../_shared/auth/tenant-access.ts";

const NO_PROFILE = { data: null };

export async function getUserContext(
  supabase: any,
  userId: string | null,
  tenantId: string,
) {
  if (!userId) {
    return {
      user_id: null,
      tenant_id: tenantId,
      display_name: "Unknown",
      email: "",
      roles: [],
      permissions: {},
    };
  }
  const member = await isTenantMember(supabase, tenantId, userId);
  const [rolesResult, permissionsResult, profileResult] = await Promise.all([
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId),
    supabase
      .from("user_permissions")
      .select("module, can_access")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId),
    member
      ? supabase
          .from("profiles")
          .select("display_name, email")
          .eq("id", userId)
          .single()
      : NO_PROFILE,
  ]);

  return {
    user_id: userId,
    tenant_id: tenantId,
    display_name: profileResult.data?.display_name || "Unknown",
    email: profileResult.data?.email || "",
    roles: (rolesResult.data || []).map((r: any) => r.role),
    permissions: (permissionsResult.data || []).reduce((acc: any, p: any) => {
      acc[p.module] = p.can_access;
      return acc;
    }, {}),
  };
}
