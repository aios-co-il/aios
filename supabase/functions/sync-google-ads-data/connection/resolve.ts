import {
  withGoogleToken,
  withGoogleTokens,
} from "../../_shared/google-oauth/integration-tokens.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { SyncDb } from "../context.ts";
import type { TableSettings } from "../request/table.ts";

export type { ConnectionSettings } from "./connectionSettings.ts";
import {
  readConnectionSettings,
  type ConnectionSettings,
} from "./connectionSettings.ts";

/** A tenant_integrations row of type google_ads. */
export type AdsConnection = {
  id: string;
  is_active?: boolean;
  api_key?: string | null;
  settings?: ConnectionSettings | null;
};

/** The table's connection candidates: the one pinned to it, else the tenant's. */
export type ConnectionCandidates = {
  /** The usable connection pinned when the table was created (`integrationId`). */
  pinned: AdsConnection | null;
  /** Without a usable pin: the active connections of the tenant and its agency source tenants, newest first, needs_reauth last. */
  fallbacks: Array<AdsConnection>;
};

/**
 * WHICH Google Ads connections the table may use: the exact one pinned when
 * the table was created (`integrationId`, multi-connection safe), else, for
 * legacy tables or a pin that was disabled or removed, every usable active
 * connection of the table's tenant or its agency source tenants. The caller
 * picks the fallback that can read the account (prepare.ts), so a newer
 * connection someone added cannot take over the tables.
 */
export async function resolveConnections(
  admin: SyncDb,
  tenantId: string,
  settings: TableSettings,
): Promise<ConnectionCandidates> {
  const chosenIntegrationId =
    settings.integrationId || settings.integration_id || null;
  if (chosenIntegrationId) {
    const { data } = await admin
      .from("tenant_integrations")
      .select("*")
      .eq("id", chosenIntegrationId)
      .eq("integration_type", "google_ads")
      .maybeSingle();
    const loaded = await withGoogleToken(serviceClient(), data);
    const pinned = loaded
      ? { ...loaded, settings: readConnectionSettings(loaded.settings) }
      : null;
    if (pinned?.is_active && pinned?.api_key) {
      return { pinned, fallbacks: [] };
    }
  }
  return { pinned: null, fallbacks: await tenantConnections(admin, tenantId) };
}

/** The usable active connections of the tenant or its agency source tenants, newest first, needs_reauth last. */
async function tenantConnections(
  admin: SyncDb,
  tenantId: string,
): Promise<Array<AdsConnection>> {
  const { data: accessRows } = await admin
    .from("agency_tenant_access")
    .select("source_tenant_id")
    .eq("accessing_tenant_id", tenantId);
  const sourceTenantIds = Array.from(
    new Set([
      tenantId,
      ...(accessRows || [])
        .map((row: { source_tenant_id: string | null }) => row.source_tenant_id)
        .filter((id): id is string => Boolean(id)),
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
  )
    .map((connection) => ({
      ...connection,
      settings: readConnectionSettings(connection.settings),
    }))
    .filter((connection) => connection?.api_key);
  return [
    ...usable.filter((connection) => !connection.settings?.needs_reauth),
    ...usable.filter((connection) => connection.settings?.needs_reauth),
  ];
}
