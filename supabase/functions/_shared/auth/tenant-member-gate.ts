/**
 * The gate for functions that take a tenant id from a signed-in caller and
 * then act on that tenant with the service role: the caller must be a member
 * of the tenant (tenant_users) or a super admin. Lookup errors throw.
 */

import type { DbClient } from "../supabase-clients.ts";
import { tenantUserAccess } from "./tenant-access.ts";

/** A 403 when the user may not act for the tenant, else null. */
export async function refuseUnlessTenantMember(
  sb: Pick<DbClient, "from" | "rpc">,
  tenantId: unknown,
  userId: string,
  headers: Record<string, string>,
): Promise<Response | null> {
  const access = await tenantUserAccess(sb, String(tenantId), userId);
  if (access.member || access.superAdmin) {
    return null;
  }
  console.warn("[tenant-member-gate] refused: caller is not a tenant member");
  return new Response(JSON.stringify({ error: "Forbidden" }), {
    status: 403,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
