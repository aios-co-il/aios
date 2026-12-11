/** What to sync: the domain and which Site Explorer report. */
export interface AhrefsConfig {
  target?: string; // Domain to analyze
  dataType:
    "site_explorer" | "backlinks" | "organic_traffic" | "referring_domains";
  country?: string;
  limit?: number;
}

/**
 * The request's config, filled from the table's integration_settings when
 * the request gave none or gave no target.
 */
export function resolveConfig(
  config: AhrefsConfig | undefined,
  settings: any,
): AhrefsConfig {
  if (config && config.target) {
    return config;
  }
  return {
    target:
      config?.target ||
      settings.targetDomain ||
      settings.target ||
      settings.domain,
    dataType: (config?.dataType ||
      settings.reportType ||
      settings.dataType ||
      "site_explorer") as AhrefsConfig["dataType"],
    country: config?.country || settings.country,
    limit: config?.limit || settings.limit,
  };
}

/**
 * SEO report tables ('seo_unified' / 'ahrefs_reports') are backed by stored
 * ahrefs_reports snapshots keyed by client; they need no target domain (the
 * target only filters there). Only live Site Explorer syncs need a target.
 */
export function isReportsBacked(settings: any): boolean {
  return (
    settings.data_source === "ahrefs_reports" ||
    settings.data_source === "seo_unified"
  );
}
