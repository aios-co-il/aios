import type { DashboardStoreSales } from "@/lib/dashboardStore";

/** Woo or Shopify totals when either has sales in range. */
export function syncedStoreFromChannels(
  woo: { revenue: number; orders: number },
  shopify: { revenue: number; orders: number },
  addToCart: number,
): (DashboardStoreSales & { source: "WooCommerce" | "Shopify" }) | null {
  if (woo.revenue > 0 || woo.orders > 0) {
    return {
      source: "WooCommerce",
      purchases: woo.orders,
      revenue: woo.revenue,
      addToCart,
    };
  }
  if (shopify.revenue > 0 || shopify.orders > 0) {
    return {
      source: "Shopify",
      purchases: shopify.orders,
      revenue: shopify.revenue,
      addToCart,
    };
  }
  return null;
}
