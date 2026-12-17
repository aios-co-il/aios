import type { DashboardPlatformFilter } from "@/lib/dashboardPlatformFilter";

const STORE_REVENUE_FILTERS: Array<DashboardPlatformFilter> = [
  "all",
  "google_analytics",
  "woocommerce",
  "shopify",
];

export function isStoreRevenueDashboardFilter(platformFilter: string) {
  return STORE_REVENUE_FILTERS.includes(
    platformFilter as DashboardPlatformFilter,
  );
}
