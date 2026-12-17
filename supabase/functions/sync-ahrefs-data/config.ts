import { getString, getPath } from "../_shared/provider-json.ts";

/** What to sync: the domain and which Site Explorer report. */
export interface AhrefsConfig {
  target?: string; // Domain to analyze
  dataType: string;
  country?: string;
  limit?: string | number | null;
}

/**
 * The request's config, filled from the table's integration_settings when
 * the request gave none or gave no target.
 */
export function resolveConfig(
  config: AhrefsConfig | undefined,
  settings: unknown,
): AhrefsConfig {
  if (config && config.target) {
    return config;
  }
  return {
    target:
      config?.target ||
      getString(settings, "targetDomain") ||
      getString(settings, "target") ||
      getString(settings, "domain"),
    dataType:
      config?.dataType ||
      getString(settings, "reportType") ||
      getString(settings, "dataType") ||
      "site_explorer",
    country: config?.country || getString(settings, "country"),
    limit: config?.limit || storedLimit(settings),
  };
}

/**
 * SEO report tables ('seo_unified' / 'ahrefs_reports') are backed by stored
 * ahrefs_reports snapshots keyed by client; they need no target domain (the
 * target only filters there). Only live Site Explorer syncs need a target.
 */
export function isReportsBacked(settings: unknown): boolean {
  return (
    getString(settings, "data_source") === "ahrefs_reports" ||
    getString(settings, "data_source") === "seo_unified"
  );
}

/** Stored numeric text remains text when the settings are written back. */
function storedLimit(settings: unknown): string | number | null | undefined {
  const value = getPath(settings, "limit");
  return typeof value === "string" ||
    typeof value === "number" ||
    value === null
    ? value
    : undefined;
}
