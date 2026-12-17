import type { Tables } from "../../_shared/database.types.ts";
import { z } from "npm:zod@3.25.76";

const accountSettings = z
  .object({
    customer_id: z.unknown(),
    ad_account_id: z.unknown(),
    account_id: z.unknown(),
    meta_account_id: z.unknown(),
  })
  .catch({});
export const CAMPAIGN_TABLE_TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
];

/** Campaign services enabled for the client. */
export function campaignServices(
  client: Pick<Tables<"clients">, "services">,
): Set<string> {
  return new Set(
    (Array.isArray(client?.services) ? client.services : [])
      .map((service: unknown) => String(service))
      .filter(
        (service: string) => service === "ppc_meta" || service === "ppc_google",
      ),
  );
}

/** Keep the report tables of the requested advertising platform. */
export function platformTables<
  T extends Pick<Tables<"crm_tables">, "integration_type">,
>(tables: Array<T>, platform: "meta" | "google"): Array<T> {
  return tables.filter((table) =>
    platform === "google"
      ? table.integration_type === "google_ads"
      : table.integration_type === "facebook_insights" ||
        table.integration_type === "facebook_ecommerce",
  );
}

/** Whether the stored platform settings contain a configured account. */
export function isAccountConnected(table: {
  integration_type?: string | null;
  integration_settings?: unknown;
}): boolean {
  const settings = accountSettings.parse(table.integration_settings || {});
  if (table.integration_type === "google_ads") {
    return !!(settings.customer_id || settings.ad_account_id);
  }
  return !!(
    settings.ad_account_id ||
    settings.account_id ||
    settings.meta_account_id
  );
}
