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
