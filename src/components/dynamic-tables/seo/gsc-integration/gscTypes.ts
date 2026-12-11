/** Date window the Search Console card fetches. */
export type GscDateRange = "28d" | "3m" | "12m";

/** Language filter for the queries table. */
export type GscLangFilter = "all" | "he" | "en";

/** One Search Console query row. */
export interface GscKeywordData {
  keyword: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

/** Query rows for the four periods the SEO dashboard compares. */
export interface GscMultiPeriodData {
  current: Array<GscKeywordData>;
  prevMonth: Array<GscKeywordData>;
  threeMonth: Array<GscKeywordData>;
  yearly: Array<GscKeywordData>;
}

/** One Search Console property and the user's access level on it. */
export interface GscSite {
  siteUrl: string;
  permissionLevel?: string;
}

/**
 * The GSC connection in use: an own/shared tenant_integrations row or the
 * org-wide fallback built from the server resolver. Its settings JSON is
 * untyped, so the row stays loose as it was before the split.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- settings JSON is untyped (client_sites, available_sites, google_email)
export type GscIntegrationRow = any;

/** Tenant-wide GSC connection resolved by resolve-seo-gsc-integration. */
export interface GscResolvedFallback {
  integrationId: string | null;
  siteUrl: string | null;
  ownerEmail?: string | null;
}
