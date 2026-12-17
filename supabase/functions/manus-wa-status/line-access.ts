import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { Json } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/** A Manus line as the status check reads it; `instanceId` is settings.instance_id. */
export type StatusLine = {
  id: string;
  tenant_id: string;
  api_key: string | null;
  instanceId: string | null;
  settings: Record<string, unknown> | null;
};

/**
 * The Manus line whose status this user may read and record: a member of the
 * line's tenant (tenant_users) or a super admin. Null for anyone else, for an
 * id that matches no line and for a row of another integration type, so a
 * caller cannot tell them apart. A failed lookup throws.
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
    .eq("integration_type", "manus_wa")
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
  const settings = isRecord(line.settings) ? line.settings : null;
  const instanceId = settings?.instance_id;
  return {
    id: line.id,
    tenant_id: line.tenant_id,
    api_key: line.api_key,
    instanceId:
      typeof instanceId === "string" && instanceId ? instanceId : null,
    settings,
  };
}

/** Merges the gateway's status and phone into the line's settings, scoped to its tenant; a failed read or write throws. */
export async function recordLineStatus(
  sb: Pick<DbClient, "from">,
  line: Pick<StatusLine, "id" | "tenant_id">,
  update: { status: unknown; phone_number: unknown },
): Promise<void> {
  const { data: current, error: readError } = await sb
    .from("tenant_integrations")
    .select("settings")
    .eq("id", line.id)
    .eq("tenant_id", line.tenant_id)
    .maybeSingle();
  if (readError) {
    throw new Error(`tenant_integrations read failed: ${readError.message}`);
  }
  const settings = {
    ...(isRecord(current?.settings) ? current.settings : {}),
    ...update,
  } as Json;
  const { error: writeError } = await sb
    .from("tenant_integrations")
    .update({ settings })
    .eq("id", line.id)
    .eq("tenant_id", line.tenant_id);
  if (writeError) {
    throw new Error(`tenant_integrations write failed: ${writeError.message}`);
  }
}

/** Whether stored settings JSON is an object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
