// Who may use a line's templates: a member of the org (or a super admin) on
// an active Meta line that is theirs, shared with the org, granted to the
// org, or permitted to them personally. Only its owner may change templates.
import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";

export type LineRow = {
  id: string;
  tenant_id: string;
  user_id: string | null;
  connection_visibility: string | null;
  settings: Json | null;
  is_active: boolean | null;
};

/** The line and whether the caller manages it, or the refusal to send. */
export async function lineAccess(
  admin: DbClient,
  userId: string,
  tenantId: string,
  integrationId: string,
): Promise<{ line: LineRow; canManage: boolean } | Response> {
  const [{ data: membership }, { data: superAdmin }, { data: line }] =
    await Promise.all([
      admin
        .from("tenant_users")
        .select("user_id")
        .eq("tenant_id", tenantId)
        .eq("user_id", userId)
        .maybeSingle(),
      admin.rpc("is_super_admin", { _user_id: userId }),
      // tenant-scope: the line may belong to another org; access is checked below.
      admin
        .from("tenant_integrations")
        .select("id,tenant_id,user_id,connection_visibility,settings,is_active")
        .eq("id", integrationId)
        .eq("integration_type", "meta_whatsapp")
        .maybeSingle(),
    ]);
  if ((!membership && superAdmin !== true) || !line?.is_active) {
    return reply({ error: "forbidden" }, 403);
  }
  const canManage = superAdmin === true || line.user_id === userId;
  const canUse =
    (await orgMayUse(admin, line, tenantId, canManage)) ||
    (await userPermitted(admin, integrationId, userId));
  if (!canUse) {
    return reply({ error: "integration_access_denied" }, 403);
  }
  return { line, canManage };
}

/** Own or org-visible line of this org, or a line granted to it. */
async function orgMayUse(
  admin: DbClient,
  line: LineRow,
  tenantId: string,
  canManage: boolean,
): Promise<boolean> {
  if (line.tenant_id === tenantId) {
    return canManage || line.connection_visibility === "org";
  }
  const { data: tenantCanUse, error } = await admin.rpc(
    "tenant_can_use_integration",
    { p_tenant_id: tenantId, p_integration_id: line.id },
  );
  if (error) {
    throw error;
  }
  return tenantCanUse === true;
}

/** A personal permission on the line. */
async function userPermitted(
  admin: DbClient,
  integrationId: string,
  userId: string,
): Promise<boolean> {
  const { data: permission } = await admin
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("integration_id", integrationId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(permission);
}
