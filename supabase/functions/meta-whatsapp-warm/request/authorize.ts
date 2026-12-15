// Who may warm a line: a member of the org (or a super admin) on an active
// line that is theirs, shared with the whole org, or granted to the org.
import type { User } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { WarmLine } from "./warm-call.ts";

export type Access = {
  user: User;
  integration: WarmLine;
  canManage: boolean;
};

/** The caller's access to the line, or the refusal to send. */
export async function authorize(
  admin: DbClient,
  jwt: string,
  tenantId: string,
  integrationId: string,
): Promise<Access | Response> {
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) {
    return reply({ error: "unauthorized" }, 401);
  }
  const user = authData.user;

  const [{ data: membership }, { data: superAdmin }, { data: integration }] =
    await Promise.all([
      admin
        .from("tenant_users")
        .select("user_id, role")
        .eq("tenant_id", tenantId)
        .eq("user_id", user.id)
        .maybeSingle(),
      admin.rpc("is_super_admin", { _user_id: user.id }),
      // tenant-scope: the line may belong to another org; access is checked below.
      admin
        .from("tenant_integrations")
        .select(
          "id,tenant_id,user_id,connection_visibility,settings,is_active,display_name",
        )
        .eq("id", integrationId)
        .eq("integration_type", "meta_whatsapp")
        .maybeSingle(),
    ]);

  if ((!membership && superAdmin !== true) || !integration?.is_active) {
    return reply({ error: "forbidden" }, 403);
  }

  const canManage = superAdmin === true || integration.user_id === user.id;
  const canUse = await mayUseLine(admin, integration, tenantId, canManage);
  if (!canUse && superAdmin !== true) {
    return reply({ error: "integration_access_denied" }, 403);
  }
  return { user, integration, canManage };
}

/** Own or org-visible line of this org, or a line granted to it. */
async function mayUseLine(
  admin: DbClient,
  integration: WarmLine,
  tenantId: string,
  canManage: boolean,
): Promise<boolean> {
  if (integration.tenant_id === tenantId) {
    return canManage || integration.connection_visibility === "org";
  }
  const { data: canShare } = await admin.rpc("tenant_can_use_integration", {
    p_tenant_id: tenantId,
    p_integration_id: integration.id,
  });
  return canShare === true;
}
