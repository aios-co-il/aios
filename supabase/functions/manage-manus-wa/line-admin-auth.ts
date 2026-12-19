/**
 * Who may manage a WhatsApp line through manage-manus-wa: create_instance,
 * get_qr_link, get_status, sync_groups and every action but send_message,
 * which send-auth.ts guards.
 *
 * - This project's service-role key: accepted. It is the trusted
 *   service-to-service path; its only caller, run-ai-agent, takes the tenant
 *   from its run and checks the line first (gateway-line-access.ts).
 * - A JWT with role "anon" or "service_role" that is not this project's key,
 *   or no signed-in user: 401.
 * - A signed-in user: a super admin, or a member of the tenant with an admin
 *   role there (ADMIN_ROLES, in tenant_users or user_roles). The tenant is
 *   the requested tenantId, else the line's. Another tenant's line, a
 *   requested integrationId with no Manus line (even with the caller's own
 *   tenantId), and a raw instanceId that is not the line's are 403, so a
 *   caller cannot tell whether a line exists.
 */

import { bearerToken, callerUserId } from "../_shared/automation-run-auth.ts";
import { isSuperAdminUser } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { isServiceKey } from "../_shared/timing-safe-equal.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import { jwtRole } from "./send-auth.ts";

/** The tenant roles that manage its lines; a free-text tenant_users role such as "member" is not one. */
const ADMIN_ROLES = new Set(["owner", "agency_owner", "team_manager"]);

/** A tenant_integrations row as manage-manus-wa reads it. */
export type ManagedLine = {
  id: string;
  tenant_id: string | null;
  api_key: string | null;
  settings: Record<string, unknown>;
};

export type LineAdminAuthInput = {
  authorization: string | null | undefined;
  serviceRoleKey: string;
  integration: Pick<ManagedLine, "id" | "tenant_id" | "settings"> | null;
  /** The integrationId the request named; `integration` is null when no Manus line has it. */
  requestedIntegrationId: string | null;
  requestedTenantId: string | null;
  requestedInstanceId: string | null;
  /** Service-role client for the caller, membership and role lookups. */
  supabase: Pick<DbClient, "auth" | "from" | "rpc">;
};

export type LineAdminAuthResult =
  | { ok: true; caller: "service_role" | "user" }
  | { ok: false; status: 401 | 403; error: string };

/** Whether this caller may manage the line or the tenant the request names; a failed lookup throws. */
export async function authorizeLineAdmin(
  input: LineAdminAuthInput,
): Promise<LineAdminAuthResult> {
  const token = bearerToken(input.authorization);
  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  if (isServiceKey(token, input.serviceRoleKey)) {
    return { ok: true, caller: "service_role" };
  }
  const role = jwtRole(token);
  if (role === "anon" || role === "service_role") {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  const userId = await callerUserId(input.supabase, token);
  if (!userId) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const { integration } = input;
  if (input.requestedIntegrationId && !integration) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  const tenantId = input.requestedTenantId || integration?.tenant_id;
  if (!tenantId || !(await mayManageTenant(input.supabase, tenantId, userId))) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  if (integration && integration.tenant_id !== tenantId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  const instanceId = integration?.settings?.instance_id;
  if (input.requestedInstanceId && input.requestedInstanceId !== instanceId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  return { ok: true, caller: "user" };
}

/** A super admin, or a member of the tenant with an admin role there. */
async function mayManageTenant(
  sb: LineAdminAuthInput["supabase"],
  tenantId: string,
  userId: string,
): Promise<boolean> {
  if (!asUuidOrNull(tenantId)) {
    return false;
  }
  const [membership, roles, superAdmin] = await Promise.all([
    sb
      .from("tenant_users")
      .select("role")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .limit(1),
    sb
      .from("user_roles")
      .select("role")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId),
    isSuperAdminUser(sb, userId),
  ]);
  if (membership.error) {
    throw new Error(`tenant_users lookup failed: ${membership.error.message}`);
  }
  if (roles.error) {
    throw new Error(`user_roles lookup failed: ${roles.error.message}`);
  }
  if (superAdmin) {
    return true;
  }
  const member = membership.data?.[0];
  if (!member) {
    return false;
  }
  return (
    ADMIN_ROLES.has(member.role ?? "") ||
    (roles.data ?? []).some((r) => ADMIN_ROLES.has(r.role))
  );
}
