// What the caller may do: share from the source automation's tenant (super
// admin, or owner/team manager/agency owner there) and into which tenants
// (super admin, or the tenants the caller is a member of).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const ADMIN_ROLES = new Set(["owner", "team_manager", "agency_owner"]);

export type SourceAccess = { isSuperAdmin: boolean; hasSourceAdmin: boolean };

/** The caller's super-admin flag and admin role on `sourceTenantId`. */
export async function sourceAccess(
  admin: SupabaseClient,
  userId: string,
  sourceTenantId: string,
): Promise<SourceAccess> {
  const { data: roles } = await admin
    .from("user_roles")
    .select("role, tenant_id")
    .eq("user_id", userId);
  const isSuperAdmin = (roles || []).some((r: any) => r.role === "super_admin");
  const hasSourceAdmin =
    isSuperAdmin ||
    (roles || []).some(
      (r: any) => r.tenant_id === sourceTenantId && ADMIN_ROLES.has(r.role),
    );
  return { isSuperAdmin, hasSourceAdmin };
}

/** The tenants the caller is a member of. */
export async function memberTenants(
  admin: SupabaseClient,
  userId: string,
): Promise<Set<unknown>> {
  const { data: memberships } = await admin
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId);
  return new Set((memberships || []).map((m: any) => m.tenant_id));
}
