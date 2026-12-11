import { withGoogleTokens } from "../../_shared/google-oauth/integration-tokens.ts";
import type { AdsDb, AdsIntegration } from "../context.ts";

/**
 * The active Google Ads connections the user can use from this tenant: the
 * tenant's own, those of tenants that granted it agency access, and those
 * shared with the user. Only rows with an access token count, once each.
 */
export async function getAccessibleGoogleAdsIntegrations(
  serviceClient: AdsDb,
  tenantId: string,
  userId: string,
): Promise<Array<AdsIntegration>> {
  const { data: accessRows } = await serviceClient
    .from("agency_tenant_access")
    .select("source_tenant_id")
    .eq("accessing_tenant_id", tenantId);
  const sourceTenantIds = Array.from(
    new Set([
      tenantId,
      ...(accessRows || [])
        .map((row: { source_tenant_id: string | null }) => row.source_tenant_id)
        .filter(Boolean),
    ]),
  );

  const { data: tenantIntegrations } = await serviceClient
    .from("tenant_integrations")
    .select("*")
    .in("tenant_id", sourceTenantIds)
    .eq("integration_type", "google_ads")
    .eq("is_active", true);

  const sharedIntegrations = await integrationsSharedWith(
    serviceClient,
    userId,
  );
  const withTokens: Array<AdsIntegration> = await withGoogleTokens(
    serviceClient,
    [...(tenantIntegrations || []), ...sharedIntegrations],
  );
  const byId = new Map<string, AdsIntegration>();
  for (const integration of withTokens) {
    if (integration?.id && integration?.api_key) {
      byId.set(integration.id, integration);
    }
  }
  return Array.from(byId.values());
}

/** Active Google Ads connections explicitly shared with the user. */
async function integrationsSharedWith(
  serviceClient: AdsDb,
  userId: string,
): Promise<Array<AdsIntegration>> {
  const { data: permissions } = await serviceClient
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("user_id", userId);
  const sharedIds = (permissions || []).map(
    (permission: { integration_id: string }) => permission.integration_id,
  );
  if (sharedIds.length === 0) {
    return [];
  }
  const { data } = await serviceClient
    .from("tenant_integrations")
    .select("*")
    .in("id", sharedIds)
    .eq("integration_type", "google_ads")
    .eq("is_active", true);
  return data || [];
}
