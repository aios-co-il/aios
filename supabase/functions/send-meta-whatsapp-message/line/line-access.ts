// send-meta-whatsapp-message: whether the user may send on a line. A line of
// another tenant must be shared with this one; within the tenant, another
// user's line must be org-visible or granted to the user.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { MetaLine } from "./find-line.ts";

export type LineUser = {
  tenantId: string;
  userId: string;
  superAdmin: boolean;
};

/** The 403 that refuses the line, else null. */
export async function lineAccessDenied(
  admin: DbClient,
  line: MetaLine,
  user: LineUser,
): Promise<Response | null> {
  if (line.tenant_id !== user.tenantId) {
    const { data: canUse, error } = await admin.rpc(
      "tenant_can_use_integration",
      { p_tenant_id: user.tenantId, p_integration_id: line.id },
    );
    if (error) {
      throw error;
    }
    if (canUse !== true && !user.superAdmin) {
      return reply({ error: "integration_not_shared_with_tenant" }, 403);
    }
    return null;
  }
  if (line.user_id === user.userId || user.superAdmin) {
    return null;
  }
  if (await mayUseColleagueLine(admin, line, user.userId)) {
    return null;
  }
  return reply({ error: "integration_access_denied" }, 403);
}

/** An org-visible line, or a private one granted to the user. */
async function mayUseColleagueLine(
  admin: DbClient,
  line: MetaLine,
  userId: string,
): Promise<boolean> {
  if ((line.connection_visibility ?? "private") === "org") {
    return true;
  }
  const { data: permission } = await admin
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("integration_id", line.id)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(permission);
}
