/**
 * The Make account a make-api call runs with. A caller that sends api_token
 * and team_id keeps using them, as before. A caller that sends only tenant_id
 * gets that tenant's saved make_api account, read with the service role, and
 * only when it is a member of the tenant (tenant_users) or a super admin, so
 * the browser never needs the token.
 */

import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The Make account details every Make API request needs. */
export type MakeCredentials = {
  apiToken: string;
  teamId: string;
  region: string;
};

/** The account to use, or the HTTP status and error to answer with. */
export type CredentialsResult =
  | { ok: true; credentials: MakeCredentials }
  | { ok: false; status: number; error: string };

/** The fields of the request body this lookup reads. */
export type CredentialsRequest = {
  api_token?: string;
  team_id?: string;
  region?: string;
  tenant_id?: string;
};

const DEFAULT_REGION = "eu1";

/** A failed result with this status and message. */
function fail(status: number, error: string): CredentialsResult {
  return { ok: false, status, error };
}

/** The Make account for the request: the one it sent, else its tenant's saved one. */
export async function resolveMakeCredentials(
  sb: Pick<DbClient, "from" | "rpc">,
  userId: string,
  body: CredentialsRequest,
): Promise<CredentialsResult> {
  if (body.api_token || !body.tenant_id) {
    if (!body.api_token || !body.team_id) {
      return fail(400, "API token and Team ID are required");
    }
    return {
      ok: true,
      credentials: {
        apiToken: body.api_token,
        teamId: body.team_id,
        region: body.region ?? DEFAULT_REGION,
      },
    };
  }
  return await savedTenantCredentials(sb, userId, body.tenant_id, body.region);
}

/** The tenant's saved make_api account, for a member of the tenant or a super admin. */
async function savedTenantCredentials(
  sb: Pick<DbClient, "from" | "rpc">,
  userId: string,
  tenantId: string,
  region: string | undefined,
): Promise<CredentialsResult> {
  const access = await tenantUserAccess(sb, tenantId, userId);
  if (!access.member && !access.superAdmin) {
    return fail(403, "Forbidden");
  }
  const { data, error } = await sb
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    // A tenant should have one make_api row (the settings screen keeps it
    // that way); if there are more, the oldest wins, so the pick is stable.
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) {
    throw new Error(`make_api lookup failed: ${error.message}`);
  }
  const settings = (data?.[0]?.settings ?? {}) as Record<string, unknown>;
  const apiToken =
    typeof settings.api_token === "string" ? settings.api_token : "";
  const teamId = settings.team_id == null ? "" : String(settings.team_id);
  if (!apiToken || !teamId) {
    return fail(400, "Make is not connected for this organization");
  }
  const saved = typeof settings.region === "string" ? settings.region : "";
  return {
    ok: true,
    credentials: {
      apiToken,
      teamId,
      region: region ?? (saved || DEFAULT_REGION),
    },
  };
}
