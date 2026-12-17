/** The tabs of a client dashboard, internal and shared alike. */
export type DashboardPlatformFilter =
  | "all"
  | "weekly"
  | "facebook"
  | "google_ads"
  | "continents"
  | "google_analytics"
  | "seo"
  | "woocommerce"
  | "shopify";

export { isStoreRevenueDashboardFilter } from "./dashboardStoreRevenuePlatforms";

const PLATFORM_RAW_TABLE_EXCLUDED = new Set<DashboardPlatformFilter>([
  "all",
  "facebook",
  "google_ads",
  "woocommerce",
  "shopify",
  "seo",
  "weekly",
  "continents",
]);

export function showsPlatformRawDataTable(platform: DashboardPlatformFilter) {
  return !PLATFORM_RAW_TABLE_EXCLUDED.has(platform);
}

export function appendStoreDashboardPlatforms(
  platforms: Array<DashboardPlatformFilter>,
  flags: { hasWoo?: boolean; hasShopify?: boolean },
) {
  if (flags.hasWoo) {
    platforms.push("woocommerce");
  }
  if (flags.hasShopify) {
    platforms.push("shopify");
  }
}
