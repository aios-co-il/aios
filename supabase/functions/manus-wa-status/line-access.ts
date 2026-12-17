import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/** A Manus line as the status check reads it. */
export type StatusLine = {
  id: string;
  tenant_id: string;
  api_key: string | null;
  settings: Record<string, unknown> | null;
};

/**
 * The line whose status this user may read and record: a member of the
 * line's tenant (tenant_users) or a super admin. Null for anyone else and for
 * an id that matches no line, so a caller cannot tell the two apart. A failed
 * lookup throws.
 */
export async function lineForCaller(
  sb: Pick<DbClient, "from" | "rpc">,
  userId: string | null | undefined,
  integrationId: string,
): Promise<StatusLine | null> {
  if (!userId || !asUuidOrNull(integrationId)) {
    return null;
  }
  const { data: line, error } = await sb
    .from("tenant_integrations")
    .select("id, tenant_id, api_key, settings")
    // tenant-scope: the caller's access to the line's tenant is checked below.
    .eq("id", integrationId)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations lookup failed: ${error.message}`);
  }
  if (!line?.tenant_id) {
    return null;
  }
  const access = await tenantUserAccess(sb, line.tenant_id, userId);
  if (!access.member && !access.superAdmin) {
    return null;
  }
  return {
    id: line.id,
    tenant_id: line.tenant_id,
    api_key: line.api_key,
    settings: isRecord(line.settings) ? line.settings : null,
  };
}

/** Whether stored settings JSON is an object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
