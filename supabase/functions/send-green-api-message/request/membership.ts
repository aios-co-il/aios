// send-green-api-message: whether the user may send for the tenant.
import type { DbClient } from "../../_shared/supabase-clients.ts";

export type Membership = { allowed: boolean; superAdmin: boolean };

/**
 * A member of the tenant or a super admin may send. Lookup errors read as
 * "no", as before.
 */
export async function tenantMembership(
  admin: DbClient,
  tenantId: string | undefined,
  userId: string,
): Promise<Membership> {
  const [{ data: membership }, { data: superAdmin }] = await Promise.all([
    admin
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId as string)
      .eq("user_id", userId)
      .maybeSingle(),
    admin.rpc("is_super_admin", { _user_id: userId }),
  ]);
  return {
    allowed: Boolean(membership) || superAdmin === true,
    superAdmin: superAdmin === true,
  };
}
