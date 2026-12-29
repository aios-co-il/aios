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
 * Credentials to call Google Ads for `customerId`, or null when none of
 * `tenantIds` has an active connection. A failed read throws. The caller has
 * already checked access to the customer, and `tenantIds` is its trusted scope.
 */
export async function googleAdsCustomerCredentials(
  db: Pick<DbClient, "from" | "rpc">,
  tenantIds: Array<string>,
  customerId: unknown,
): Promise<GoogleAdsCustomerCredentials | null> {
  // tenant-scope: tenantIds is the caller's own org, or the orgs the agent's tool scope resolved for it, never a request body.
  const { data: connections, error } = await db
    .from("tenant_integrations")
    .select("id, settings")
    .in("tenant_id", tenantIds)
    .eq("integration_type", "google_ads")
    .eq("is_active", true);
  if (error) {
    throw new Error(`tenant_integrations: ${error.message}`);
  }
  if (connections.length === 0) {
    return null;
  }

  const table = await reportTableLogin(db, tenantIds, customerId);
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

/** The manager and the connection the customer's last synced report table uses, or null without such a table. */
async function reportTableLogin(
  db: Pick<DbClient, "from">,
  tenantIds: Array<string>,
  customerId: unknown,
): Promise<{ managerId: string | null; connectionId?: string } | null> {
  const variants = googleCustomerVariants(customerId);
  if (!variants) {
    return null;
  }

  // tenant-scope: the same tenantIds as the connection read above; the caller checked access to the customer first.
  const { data, error } = await db
    .from("crm_tables")
    .select("integration_settings")
    .in("tenant_id", tenantIds)
    .eq("integration_type", "google_ads")
    .in("integration_settings->>customer_id", variants)
    .order("last_sync_at", { ascending: false, nullsFirst: false });
  if (error) {
    throw new Error(`crm_tables: ${error.message}`);
  }

  // Tables filled by Make or a webhook never call Google, so they name no manager.
  const settings = data
    .map((row) => tableSettingsSchema.parse(row.integration_settings))
    .find(({ data_source }) => !PUSHED_SOURCES.includes(data_source ?? ""));

  return settings
    ? {
        managerId: normalizeGoogleAdsCustomerId(settings.manager_id),
        connectionId: settings.integrationId || settings.integration_id,
      }
    : null;
}

const PUSHED_SOURCES = ["make_api", "webhook"];

const optionalText = z.string().optional().catch(undefined);

const tableSettingsSchema = z
  .object({
    data_source: optionalText,
    manager_id: z.unknown(),
    integrationId: optionalText,
    integration_id: optionalText,
  })
  .catch({});
