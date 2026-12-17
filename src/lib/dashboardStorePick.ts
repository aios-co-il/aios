import {
  getAddToCartFromData,
  getPurchasesFromData,
  getRevenueFromData,
} from "@/lib/adsMetrics";
import type {
  DashboardSourceRecord,
  DashboardStore,
  DashboardStoreSales,
} from "./dashboardCombinedFigures";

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

/** WooCommerce, then Shopify, then Analytics daily rows. */
export function dashboardStore(
  records: Array<DashboardSourceRecord>,
  woo: { revenue: number; orders: number },
  shopify: { revenue: number; orders: number } = { revenue: 0, orders: 0 },
): DashboardStore | null {
  const analytics = analyticsSales(records);
  if (woo.revenue > 0 || woo.orders > 0) {
    return {
      source: "WooCommerce",
      purchases: woo.orders,
      revenue: woo.revenue,
      addToCart: analytics.addToCart,
    };
  }
  if (shopify.revenue > 0 || shopify.orders > 0) {
    return {
      source: "Shopify",
      purchases: shopify.orders,
      revenue: shopify.revenue,
      addToCart: analytics.addToCart,
    };
  }
  if (analytics.revenue > 0 || analytics.purchases > 0) {
    return { source: "Analytics", ...analytics };
  }
  return null;
}
