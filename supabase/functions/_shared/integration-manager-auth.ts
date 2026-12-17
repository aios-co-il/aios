import { isSuperAdmin } from "./automation-run-auth.ts";
import { corsHeaders } from "./cors.ts";
import type { DbClient } from "./supabase-clients.ts";

const MANAGER_USER_ROLES = new Set(["owner", "agency_owner", "team_manager"]);
const MANAGER_TENANT_USER_ROLES = new Set(["owner", "agency_owner"]);

/**
 * Integration connect/disconnect: owners, agency owners and team managers in
 * user_roles, or owner/agency_owner on tenant_users; super admins only when
 * acting in the tenant (get_user_tenant_id).
 */
export async function requireIntegrationManager(
  db: Pick<DbClient, "from" | "rpc">,
  userId: string,
  tenantId: string,
): Promise<void> {
  if (await isSuperAdmin(db, userId)) {
    const { data, error } = await db.rpc("get_user_tenant_id", {
      _user_id: userId,
    });
    if (error) {
      throw error;
    }
    if (data === tenantId) {
      return;
    }
    throw integrationManagerForbidden();
  }

  const { data: roles, error: rolesError } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId);
  if (rolesError) {
    throw rolesError;
  }
  if ((roles ?? []).some((r) => MANAGER_USER_ROLES.has(r.role))) {
    return;
  }

  const { data: member, error: memberError } = await db
    .from("tenant_users")
    .select("role")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (memberError) {
    throw memberError;
  }
  if (member?.role && MANAGER_TENANT_USER_ROLES.has(member.role)) {
    return;
  }

  throw integrationManagerForbidden();
}

function integrationManagerForbidden(): never {
  throw new Response(JSON.stringify({ error: "forbidden" }), {
    status: 403,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
