import { normalizeGoogleAdsCustomerId } from "../../_shared/ads-sync/google-customer-id.ts";
import { adsFetch } from "../connection/session.ts";
import { googleConfig, type SyncDb } from "../context.ts";
import { detectGoogleAdsError } from "../google-ads-errors.ts";
import { type AdsApi, postSearchStream } from "../gaql/search.ts";

/** Manager accounts this project used before managers were stored per table. */
const KNOWN_MCCS = ["1625878765", "4568787244", "8225555809", "6200958104"];

/**
 * Retries the campaign query through each candidate manager (MCC): those
 * stored on the tenant's other tables, the known ones, then every account the
 * token can reach. The first answer without an error wins.
 */
export async function discoverManager(
  admin: SyncDb,
  api: AdsApi,
  tenantId: string,
  query: string,
): Promise<{ data: unknown; mcc: string } | null> {
  console.log(
    "[sync-google-ads] First attempt failed, trying to discover MCC for account",
    api.customerId,
  );
  const candidates = Array.from(
    new Set([
      ...(await tenantManagers(admin, tenantId)),
      ...KNOWN_MCCS,
      ...(await accessibleCustomers(api)),
    ]),
  );
  console.log(
    `[sync-google-ads] MCC candidates to try (${candidates.length}):`,
    candidates,
  );

  for (const mcc of candidates) {
    if (!mcc || mcc === api.customerId) {
      continue;
    }
    const retryResponse = await postSearchStream(api, query, mcc);
    const retryData = await retryResponse.json().catch(() => null);
    if (retryData && !detectGoogleAdsError(retryData)) {
      console.log(`[sync-google-ads] Found working MCC: ${mcc}`);
      return { data: retryData, mcc };
    }
    console.log(
      `[sync-google-ads] MCC ${mcc} failed:`,
      JSON.stringify(detectGoogleAdsError(retryData)).slice(0, 200),
    );
  }
  return null;
}

/** Managers already found for the tenant's other Google Ads tables. */
async function tenantManagers(
  admin: SyncDb,
  tenantId: string,
): Promise<Array<string>> {
  const { data: tenantTables } = await admin
    .from("crm_tables")
    .select("integration_settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads");
  return Array.from(
    new Set(
      (tenantTables || [])
        .map((t: { integration_settings: { manager_id?: unknown } }) =>
          normalizeGoogleAdsCustomerId(t.integration_settings?.manager_id),
        )
        .filter((id: string | null): id is string => id !== null),
    ),
  );
}

/** Every account the token can reach (listAccessibleCustomers); none when the call fails. */
async function accessibleCustomers(api: AdsApi): Promise<Array<string>> {
  try {
    const listResponse = await adsFetch(
      api.session,
      "https://googleads.googleapis.com/v23/customers:listAccessibleCustomers",
      {
        method: "GET",
        headers: { "developer-token": googleConfig().developerToken },
      },
    );
    const listData = await listResponse.json();
    return (listData?.resourceNames || [])
      .map((r: unknown) => (typeof r === "string" ? r.split("/")[1] : null))
      .filter(Boolean);
  } catch (e) {
    console.warn("[sync-google-ads] listAccessibleCustomers failed:", e);
    return [];
  }
}
