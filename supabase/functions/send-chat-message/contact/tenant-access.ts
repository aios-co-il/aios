// The caller may message only contacts of a tenant they belong to.
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** True when the user is a member of the tenant. */
export async function hasTenantAccess(
  db: DbClient,
  userId: string,
  tenantId: string | null,
): Promise<boolean> {
  const { data, error } = await db
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("tenant_id", String(tenantId))
    .maybeSingle();
  return !error && Boolean(data);
}
