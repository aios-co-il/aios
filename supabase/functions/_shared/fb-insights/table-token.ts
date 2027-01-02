/**
 * The Facebook token a CRM table syncs with (sync-facebook-insights,
 * sync-facebook-ecommerce): the connection stored on the table
 * (integration_settings.integration_id), but only when the table's tenant may
 * use it (its own, or shared with it: tenant_can_use_integration); else the
 * tenant's newest active org/private Facebook connection; else any active one.
 * A shared row without a token borrows its source's token. A failed read of
 * a connection throws, so it is not mistaken for a missing one.
 */
import { tenantCanUseIntegration } from "../auth/tenant-access.ts";
import type { DbClient } from "../supabase-clients.ts";

type Integration = {
  api_key?: string | null;
  shared_from_integration_id?: string | null;
} | null;

const FB_TYPES = ["facebook", "facebook_lead_ads"];

/** Whether the table's tenant may use the stored connection; a failed check is no. */
async function mayUseStored(
  admin: DbClient,
  tenantId: string,
  integrationId: string,
  source: string,
): Promise<boolean> {
  try {
    return await tenantCanUseIntegration(admin, tenantId, integrationId);
  } catch (e) {
    console.warn(`[${source}] ${(e as Error).message}`);
    return false;
  }
}

/** The stored connection, when the tenant may use it. */
async function storedIntegration(
  admin: DbClient,
  tenantId: string,
  storedId: string,
  source: string,
): Promise<Integration> {
  if (!(await mayUseStored(admin, tenantId, storedId, source))) {
    console.warn(
      `[${source}] stored integration ${storedId} is not usable by tenant ${tenantId}; using the tenant's own connection`,
    );
    return null;
  }
  const { data, error } = await admin
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("id", storedId)
    .in("integration_type", FB_TYPES)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw lookupFailed(source, error.message);
  }
  return data;
}

/** The tenant's newest active Facebook connection (org/private ones first). */
async function tenantIntegration(
  admin: DbClient,
  tenantId: string,
  orgOrPrivateOnly: boolean,
  source: string,
): Promise<Integration> {
  let query = admin
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenantId)
    .in("integration_type", FB_TYPES)
    .eq("is_active", true);
  if (orgOrPrivateOnly) {
    query = query.in("connection_visibility", ["org", "private"]);
  }
  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw lookupFailed(source, error.message);
  }
  return data;
}

/** Logs why a connection read failed and returns the error callers answer with. */
function lookupFailed(source: string, message: string): Error {
  console.error(`[${source}] Facebook connection lookup failed: ${message}`);
  return new Error("Failed to read the Facebook connection");
}

/**
 * The access token for the table, or null when none is configured.
 * `checkSharedSource`: borrow a shared row's token only when the tenant may
 * use the source too, as row-level security had it for a signed-in caller.
 */
export async function resolveFacebookToken(
  admin: DbClient,
  tenantId: string,
  settings: Record<string, unknown>,
  source: string,
  checkSharedSource = false,
): Promise<string | null> {
  const storedId = (settings.integration_id ||
    settings.integrationId ||
    null) as string | null;
  let integration: Integration = null;
  if (storedId) {
    integration = await storedIntegration(admin, tenantId, storedId, source);
  }
  if (!integration?.api_key) {
    integration = await tenantIntegration(admin, tenantId, true, source);
  }
  if (!integration?.api_key) {
    integration = await tenantIntegration(admin, tenantId, false, source);
  }
  if (integration?.shared_from_integration_id && !integration?.api_key) {
    const sharedId = integration.shared_from_integration_id;
    if (
      checkSharedSource &&
      !(await mayUseStored(admin, tenantId, sharedId, source))
    ) {
      console.warn(
        `[${source}] shared source ${sharedId} is not usable by tenant ${tenantId}`,
      );
      return null;
    }
    const { data: shared, error } = await admin
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", sharedId)
      .eq("is_active", true)
      .maybeSingle();
    if (error) {
      throw lookupFailed(source, error.message);
    }
    if (shared?.api_key) {
      integration = { ...integration, api_key: shared.api_key };
    }
  }
  return integration?.api_key ?? null;
}
