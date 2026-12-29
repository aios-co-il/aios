/**
 * The Google Ads credentials for one customer (AIO-814). Most accounts are
 * reached through a manager (MCC), and Google refuses them unless the call
 * names it. The manager is saved on the customer's report table, not on the
 * connection, so both are read here.
 */
import { z } from "npm:zod@3.25.76";
import { normalizeGoogleAdsCustomerId } from "../ads-sync/google-customer-id.ts";
import { googleCustomerVariants } from "../ad-tools/ids.ts";
import type { DbClient } from "../supabase-clients.ts";
import { googleAdsCredentials } from "./google-ads-config.ts";
import { withGoogleToken } from "./integration-tokens.ts";

export type GoogleAdsCustomerCredentials = {
  refreshToken: string | undefined;
  /** The login-customer-id header, digits only; undefined for an account connected directly. */
  loginCustomerId: string | undefined;
};

/**
 * Credentials to call Google Ads for `customerId`, or null when the tenant has
 * no active connection. A failed read throws. The caller has already authorized
 * the call and passes the tenant it resolved, never one from a user's body.
 */
export async function googleAdsCustomerCredentials(
  db: Pick<DbClient, "from" | "rpc">,
  tenantId: string,
  customerId: unknown,
): Promise<GoogleAdsCustomerCredentials | null> {
  const { data: connections, error } = await db
    .from("tenant_integrations")
    .select("id, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  if (error) {
    throw new Error(`tenant_integrations: ${error.message}`);
  }
  if (connections.length === 0) {
    return null;
  }

  const table = await reportTableAccess(db, tenantId, customerId);
  const pinned = connections.find(({ id }) => id === table?.connectionId);
  const connection = await withGoogleToken(db, pinned ?? connections[0]);
  const { refreshToken, loginCustomerId } = googleAdsCredentials(connection);

  return {
    refreshToken,
    loginCustomerId:
      table?.managerId ??
      normalizeGoogleAdsCustomerId(loginCustomerId) ??
      undefined,
  };
}

/** The manager and the connection the customer's report table uses, or null without such a table: the last synced one that names a manager, else the last synced. */
async function reportTableAccess(
  db: Pick<DbClient, "from">,
  tenantId: string,
  customerId: unknown,
): Promise<{ managerId: string | null; connectionId?: string } | null> {
  const variants = googleCustomerVariants(customerId);
  if (!variants) {
    return null;
  }

  const { data, error } = await db
    .from("crm_tables")
    .select("integration_settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads")
    .in("integration_settings->>customer_id", variants)
    .order("last_sync_at", { ascending: false, nullsFirst: false });
  if (error) {
    throw new Error(`crm_tables: ${error.message}`);
  }

  const tables = data.map(({ integration_settings }) => {
    const settings = tableSettingsSchema.parse(integration_settings);
    return {
      managerId: normalizeGoogleAdsCustomerId(settings.manager_id),
      connectionId: settings.integrationId || settings.integration_id,
    };
  });

  return tables.find(({ managerId }) => managerId) ?? tables[0] ?? null;
}

const optionalText = z.string().optional().catch(undefined);

const tableSettingsSchema = z
  .object({
    manager_id: z.unknown(),
    integrationId: optionalText,
    integration_id: optionalText,
  })
  .catch({});
