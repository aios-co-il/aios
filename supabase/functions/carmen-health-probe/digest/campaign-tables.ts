export const CAMPAIGN_TABLE_TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
];

export function campaignServices(client: any): Set<string> {
  return new Set(
    (Array.isArray(client?.services) ? client.services : [])
      .map((service: unknown) => String(service))
      .filter(
        (service: string) => service === "ppc_meta" || service === "ppc_google",
      ),
  );
}

export function platformTables(
  tables: Array<any>,
  platform: "meta" | "google",
): Array<any> {
  return tables.filter((table) =>
    platform === "google"
      ? table.integration_type === "google_ads"
      : table.integration_type === "facebook_insights" ||
        table.integration_type === "facebook_ecommerce",
  );
}

export function isAccountConnected(table: any): boolean {
  const settings = table.integration_settings || {};
  if (table.integration_type === "google_ads") {
    return !!(settings.customer_id || settings.ad_account_id);
  }
  return !!(
    settings.ad_account_id ||
    settings.account_id ||
    settings.meta_account_id
  );
}
