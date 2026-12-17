/**
 * Who may use github-agent for a tenant. The function runs on the service
 * role, so it checks the caller itself: a signed-in user must be a member of
 * the tenant or a super admin, and only the tenant's owner or agency owner (or a
 * super admin) may approve, reject or run a code fix, which opens a pull
 * request with the tenant's GitHub token. Internal calls with the
 * service-role key (Carmen's delegate tool) carry no user and are trusted.
 */
import {
  isSuperAdminUser,
  isTenantMember,
} from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { corsHeaders } from "./config.ts";

const ADMIN_ACTIONS = ["approve_action", "reject_action", "fix_code"];

function forbidden(error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status: 403,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function isTenantAdmin(
  sb: Pick<DbClient, "from">,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await sb
    .from("user_roles")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .in("role", ["owner", "agency_owner"])
    .limit(1);
  if (error) {
    throw new Error(`user_roles lookup failed: ${error.message}`);
  }
  return (data ?? []).length > 0;
}

/** The 403 for a user outside the tenant or without the right to the action, or null. */
export async function callerDenied(
  sb: Pick<DbClient, "from" | "rpc">,
  tenantId: string,
  userId: string | null,
  action: string,
): Promise<Response | null> {
  if (!userId) {
    if (ADMIN_ACTIONS.includes(action)) {
      console.log(
        `[github-agent] service-role call for admin action ${action} (tenant ${tenantId})`,
      );
    }
    return null;
  }
  if (await isSuperAdminUser(sb, userId)) {
    return null;
  }
  if (!(await isTenantMember(sb, tenantId, userId))) {
    console.warn(
      `[github-agent] refused user ${userId} for tenant ${tenantId}`,
    );
    return forbidden("Not a member of this organization");
  }
  if (ADMIN_ACTIONS.includes(action)) {
    if (!(await isTenantAdmin(sb, tenantId, userId))) {
      return forbidden("Only an organization admin may do this");
    }
  }
  return null;
}
