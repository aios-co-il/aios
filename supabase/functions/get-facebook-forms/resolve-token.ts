/**
 * The Facebook user token a get-facebook-forms call runs with when the
 * browser sends integration_id instead of access_token. The token is read
 * with the service role and never goes back to the browser. The caller must
 * be a member of the integration's tenant (tenant_users) or a super admin;
 * a connection shared from another tenant's integration uses the source's
 * token only while the source is active and shared with this tenant
 * (tenant_can_use_integration), or for a super admin.
 */

import { mayUseLine, tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/** The token to use, no saved token, or the HTTP status and error to answer with. */
export type TokenResult =
  | { ok: true; token: string }
  | { ok: true; token: null }
  | { ok: false; status: number; error: string };

type IntegrationRow = {
  id: string;
  tenant_id: string | null;
  api_key: string | null;
  is_active: boolean | null;
  shared_from_integration_id: string | null;
};

const COLUMNS = "id, tenant_id, api_key, is_active, shared_from_integration_id";

/** A failed result with this status and message. */
function fail(status: number, error: string): TokenResult {
  return { ok: false, status, error };
}

/** One tenant_integrations row by id, or null. */
async function loadIntegration(
  sb: Pick<DbClient, "from">,
  id: string,
): Promise<IntegrationRow | null> {
  // tenant-scope: read by id; the caller's access to the row's tenant (and,
  // for a source, the sharing) is checked before its token is used.
  const { data, error } = await sb
    .from("tenant_integrations")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations lookup failed: ${error.message}`);
  }
  return (data as IntegrationRow | null) ?? null;
}

/** The Facebook token of the integration, or of the integration it is shared from. */
export async function resolveIntegrationToken(
  sb: Pick<DbClient, "from" | "rpc">,
  userId: string,
  integrationId: string,
): Promise<TokenResult> {
  const row = asUuidOrNull(integrationId)
    ? await loadIntegration(sb, integrationId)
    : null;
  if (!row?.tenant_id) {
    return fail(404, "Integration not found");
  }
  const access = await tenantUserAccess(sb, row.tenant_id, userId);
  if (!access.member && !access.superAdmin) {
    return fail(403, "Forbidden");
  }
  if (row.api_key) {
    return { ok: true, token: row.api_key };
  }
  if (!row.shared_from_integration_id) {
    return { ok: true, token: null };
  }
  const source = await loadIntegration(sb, row.shared_from_integration_id);
  if (!source || source.is_active !== true || !source.api_key) {
    return { ok: true, token: null };
  }
  const allowed = await mayUseLine(sb, row.tenant_id, access, {
    id: source.id,
    tenant_id: source.tenant_id,
  });
  if (!allowed) {
    return fail(403, "Forbidden");
  }
  return { ok: true, token: source.api_key };
}
