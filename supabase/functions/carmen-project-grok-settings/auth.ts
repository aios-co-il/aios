import type { DbClient } from "../_shared/supabase-clients.ts";

/** Refuses callers who are not the super admin acting in this tenant. */
export async function requireProjectRouteOwner(
  sb: DbClient,
  userId: string,
  tenantId: string,
): Promise<void> {
  const { data: superAdmin, error: saErr } = await sb.rpc("is_super_admin", {
    _user_id: userId,
  });
  if (saErr) {
    throw new Error(`Super admin check: ${saErr.message}`);
  }
  if (!superAdmin) {
    throw new HttpError(403, "Only a super admin may change these settings");
  }
  const member = await sb
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const acting = await sb.rpc("get_user_tenant_id", { _user_id: userId });
  const inOrg = member.data?.tenant_id === tenantId || acting.data === tenantId;
  if (!inOrg) {
    throw new HttpError(403, "Not a member of this organization");
  }
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
