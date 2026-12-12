// The roles, module permissions and profile of a user in a tenant.

export async function getUserContext(
  supabase: any,
  userId: string,
  tenantId: string,
) {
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
    supabase
      .from("profiles")
      .select("display_name, email")
      .eq("id", userId)
      .single(),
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
