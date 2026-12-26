/** The sync outcome for one site; earlier resource writes may already exist. */
export interface SiteSummary {
  site_id: string;
  site_url?: string;
  error?: string;
  orders_synced?: number;
  products_synced?: number;
  customers_synced?: number;
}

/** The WooCommerce handler's normal and no-sites response bodies. */
export interface WooSyncResult {
  success?: boolean;
  sites_processed: number;
  summaries?: Array<SiteSummary>;
  message?: string;
}

/** A failed sync must stay visible even when the HTTP request succeeded. */
export function wooSyncFailure(
  result: WooSyncResult,
  siteId?: string,
): string | null {
  if (siteId) {
    const summary = result.summaries?.find((site) => site.site_id === siteId);

    return summary
      ? summary.error || null
      : "WooCommerce sync returned no result for this site";
  }

  const failed = result.summaries?.filter((site) => site.error) ?? [];

  if (failed.length > 0) {
    return failed.map((site) => `${site.site_id}: ${site.error}`).join("; ");
  }

  return result.success === false ? "WooCommerce sync failed" : null;
}
