import {
  withGoogleToken,
  withGoogleTokens,
} from "../../_shared/google-oauth/integration-tokens.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { SyncDb } from "../context.ts";
import type { TableSettings } from "../request/table.ts";

/** The settings JSON of a Google Ads connection. */
export type ConnectionSettings = Record<string, unknown> & {
  refresh_token?: string;
  expires_at?: string;
  needs_reauth?: boolean;
  last_auth_error?: string;
  last_auth_error_at?: string;
};

/** A tenant_integrations row of type google_ads. */
export type AdsConnection = {
  id: string;
  is_active?: boolean;
  api_key?: string | null;
  settings?: ConnectionSettings | null;
};

/**
 * WHICH Google Ads connection the table uses: the exact one pinned when the
 * table was created (`integrationId`, multi-connection safe), else, for legacy
 * tables, an active one of the table's tenant or its agency source tenants,
 * newest first, preferring one not flagged needs_reauth. Never `.maybeSingle()`
 * on the fallback: it throws once a tenant has 2+ Google Ads connections.
 */
export async function resolveConnection(
  admin: SyncDb,
  tenantId: string,
  settings: TableSettings,
): Promise<AdsConnection | null> {
  const chosenIntegrationId =
    settings.integrationId || settings.integration_id || null;
  if (chosenIntegrationId) {
    const { data } = await admin
      .from("tenant_integrations")
      .select("*")
      .eq("id", chosenIntegrationId)
      .eq("integration_type", "google_ads")
      .maybeSingle();
    const pinned: AdsConnection | null = await withGoogleToken(
      serviceClient(),
      data,
    );
    // A disabled/removed pinned connection falls through to the resolver instead of failing the table.
    if (pinned?.is_active && pinned?.api_key) {
      return pinned;
    }
  }
  return await newestTenantConnection(admin, tenantId);
}

/** The newest usable active connection of the tenant or its agency source tenants. */
async function newestTenantConnection(
  admin: SyncDb,
  tenantId: string,
): Promise<AdsConnection | null> {
  const { data: accessRows } = await admin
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

  const { data: candidates } = await admin
    .from("tenant_integrations")
    .select("*")
    .in("tenant_id", sourceTenantIds)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });

  const usable: Array<AdsConnection> = (
    await withGoogleTokens(serviceClient(), candidates || [])
  ).filter((connection: AdsConnection) => connection?.api_key);
  return (
    usable.find((connection) => !connection.settings?.needs_reauth) ||
    usable[0] ||
    null
  );
}
