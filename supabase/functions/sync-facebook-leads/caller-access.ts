/**
 * Who may run sync-facebook-leads: the service role, or a signed-in member of
 * the body's tenant_id (or a super admin). A given integration_id must be the
 * tenant's own or one the tenant may use (tenant_can_use_integration); a super
 * admin may name any. The sync writes with the service role, so this check is
 * what keeps a caller inside their own tenant.
 */
import {
  bearerFrom,
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import {
  tenantCanUseIntegration,
  tenantUserAccess,
} from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { corsHeaders } from "./cors.ts";
import { isOAuthClientToken } from "../_shared/oauth-client-token.ts";

type Db = Pick<DbClient, "from" | "rpc">;

/** What the check needs from the request and the environment. */
export type CallerCheck = {
  authorization: string | null;
  serviceRoleKeys: Array<string>;
  /** The signed-in user behind a token, or null. */
  userIdOf: (token: string) => Promise<string | null>;
  db: Db;
  tenantId: string;
  integrationId?: string | null;
};

/** A JSON error response with the function's CORS headers. */
function denied(status: 401 | 403, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Whether the tenant may sync from the integration: its own row, or one it may use. A missing row is left to the sync, which answers "No Facebook integrations found". */
async function mayUseIntegration(
  db: Db,
  tenantId: string,
  integrationId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("id, tenant_id")
    .eq("id", integrationId)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations lookup failed: ${error.message}`);
  }
  if (!data || data.tenant_id === tenantId) {
    return true;
  }
  return await tenantCanUseIntegration(db, tenantId, integrationId);
}

/** Null when the caller may run this sync, else the 401/403 response to send. */
export async function syncCallerDenied(
  check: CallerCheck,
): Promise<Response | null> {
  if (isGatewayServiceRoleRequest(check.authorization, check.serviceRoleKeys)) {
    return null;
  }
  const token = bearerFrom(check.authorization);
  const userId = token ? await check.userIdOf(token) : null;
  if (!userId) {
    return denied(401, "Unauthorized");
  }
  const access = await tenantUserAccess(check.db, check.tenantId, userId);
  if (access.superAdmin) {
    return null;
  }
  if (!access.member) {
    return denied(403, "Forbidden");
  }
  if (
    check.integrationId &&
    !(await mayUseIntegration(check.db, check.tenantId, check.integrationId))
  ) {
    return denied(403, "Forbidden");
  }
  return null;
}

/** syncCallerDenied for a request, with the project's service keys and the service client's auth. */
export function requestCallerDenied(
  req: Request,
  service: Pick<DbClient, "from" | "rpc" | "auth">,
  tenantId: string,
  integrationId?: string | null,
): Promise<Response | null> {
  return syncCallerDenied({
    authorization: req.headers.get("authorization"),
    serviceRoleKeys: projectServiceRoleKeys((name) => Deno.env.get(name)),
    userIdOf: async (token) =>
      isOAuthClientToken(token)
        ? null
        : ((await service.auth.getUser(token)).data?.user?.id ?? null),
    db: service,
    tenantId,
    integrationId,
  });
}
