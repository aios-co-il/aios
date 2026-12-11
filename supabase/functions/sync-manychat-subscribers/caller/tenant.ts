import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** The requested tenant if the user is a member of it, or the 403/500 response to send. */
async function requestedTenant(
  db: Db,
  userId: string,
  requestedTenantId: string,
): Promise<string | Response> {
  const { data: membership, error: membershipError } = await db
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("tenant_id", requestedTenantId)
    .maybeSingle();
  if (membershipError) {
    console.error("❌ Membership check error:", membershipError);
    return json({ error: "Failed to verify tenant access" }, 500);
  }
  if (!membership) {
    console.error(
      "❌ User not member of requested tenant:",
      userId,
      requestedTenantId,
    );
    return json({ error: "Access denied to requested tenant" }, 403);
  }
  return requestedTenantId;
}

/** The user's default tenant (get_user_tenant_id), or the 404/500 response to send. */
async function defaultTenant(
  db: Db,
  userId: string,
): Promise<string | Response> {
  const { data: resolvedTenantId, error: tenantError } = await db.rpc(
    "get_user_tenant_id",
    { _user_id: userId },
  );
  if (tenantError) {
    console.error("❌ Tenant lookup error:", tenantError);
    return json({ error: "Failed to resolve tenant" }, 500);
  }
  if (!resolvedTenantId) {
    console.error("❌ Tenant not found for user:", userId);
    return json({ error: "Tenant not found" }, 404);
  }
  return resolvedTenantId;
}

/** The tenant to sync: the requested one the user belongs to, else the user's default. */
export function syncTenant(
  db: Db,
  userId: string,
  requestedTenantId: string | undefined,
): Promise<string | Response> {
  return requestedTenantId
    ? requestedTenant(db, userId, requestedTenantId)
    : defaultTenant(db, userId);
}
