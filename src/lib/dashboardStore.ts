import {
  getAddToCartFromData,
  getPurchasesFromData,
  getRevenueFromData,
} from "@/lib/adsMetrics";
import type { DashboardRevenueSource } from "@/lib/dashboardCombinedFigures";
import { syncedStoreFromChannels } from "@/lib/dashboardStorePick";

export type DashboardSourceRecord = {
  _source?: string;
  data?: Record<string, unknown> | null;
};

export type DashboardStoreSales = {
  purchases: number;
  revenue: number;
  addToCart: number;
};

export type DashboardStore = DashboardStoreSales & {
  source: DashboardRevenueSource;
};

/** WooCommerce, Shopify, or Analytics as the dashboard store for the range. */
export function dashboardStore(
  records: Array<DashboardSourceRecord>,
  woo: { revenue: number; orders: number },
  shopify?: { revenue: number; orders: number },
): DashboardStore | null {
  const analytics = analyticsSales(records);
  const synced = syncedStoreFromChannels(
    woo,
    shopify ?? { revenue: 0, orders: 0 },
    analytics.addToCart,
  );
  if (synced) {
    return synced;
  }
  if (analytics.revenue > 0 || analytics.purchases > 0) {
    return { source: "Analytics", ...analytics };
  }
  return null;
}

function analyticsSales(
  records: Array<DashboardSourceRecord>,
): DashboardStoreSales {
  const sales = { purchases: 0, revenue: 0, addToCart: 0 };
  for (const record of records) {
    const data = record.data;
    if (
      record._source !== "google_analytics" ||
      data?.report_type !== "daily"
    ) {
      continue;
    }
    sales.purchases += getPurchasesFromData(data);
    sales.revenue += getRevenueFromData(data);
    sales.addToCart += getAddToCartFromData(data);
  }
  return sales;
}
