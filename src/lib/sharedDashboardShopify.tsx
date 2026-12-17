import { Store } from "lucide-react";
import { PublicShopifyView } from "@/components/dynamic-tables/PublicShopifyView";
import type { ResponsiveTabItem } from "@/components/ui/responsive-tabs-list";
import { useSharedShopifySummary } from "@/hooks/useSharedShopifySummary";
import {
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
  type ShopifyOrderRevenueRow,
} from "@/lib/shopifyOrderRevenue";

export function sharedDashboardShopifyPayload(data: unknown) {
  const shopify = (
    data as {
      shopify?: { sites?: Array<unknown>; orders?: Array<unknown> };
    }
  )?.shopify;
  const shopifySites = shopify?.sites || [];
  const shopifyOrders = shopify?.orders || [];
  return {
    shopifySites,
    shopifyOrders,
    hasShopify: shopifySites.length > 0,
  };
}

export function storeTabHasSalesData(
  connected: boolean,
  summary: { revenue: number; orders?: number; orderCount?: number },
) {
  if (!connected) {
    return false;
  }
  const orders = summary.orders ?? summary.orderCount ?? 0;
  return summary.revenue > 0 || orders > 0;
}

export function shopifySharedDashboardTab(
  availablePlatforms: Array<string>,
): ResponsiveTabItem | null {
  if (!availablePlatforms.includes("shopify")) {
    return null;
  }
  return {
    value: "shopify",
    label: "Shopify",
    iconNode: <Store className="h-4 w-4 text-lime-700" />,
  };
}

export function SharedShopifyOrdersPanel(props: {
  sites: Array<unknown>;
  orders: Array<unknown>;
}) {
  return <PublicShopifyView sites={props.sites} orders={props.orders} />;
}

export function appendShopifyDashboardTab(
  tabItems: Array<ResponsiveTabItem>,
  availablePlatforms: Array<string>,
) {
  const shopifyTab = shopifySharedDashboardTab(availablePlatforms);
  if (shopifyTab) {
    tabItems.push(shopifyTab);
  }
}

export function shopifyTotalsFromSharedPayload(payload: unknown) {
  const orders = sharedDashboardShopifyPayload(payload).shopifyOrders;
  const valid = filterShopifyOrdersForRevenue(
    orders as Array<ShopifyOrderRevenueRow>,
    null,
  );
  return { revenue: sumShopifyRevenue(valid), orders: valid.length };
}

export function useSharedDashboardShopifyBundle(data: unknown) {
  const { shopifySites, shopifyOrders, hasShopify } =
    sharedDashboardShopifyPayload(data);
  const shopifySummary = useSharedShopifySummary(shopifyOrders);
  const hasShopifyData = storeTabHasSalesData(hasShopify, shopifySummary);
  return {
    hasShopify,
    hasShopifyData,
    shopifyGoals: {
      revenue: shopifySummary.revenue,
      orders: shopifySummary.orderCount,
    },
    shopifySites,
    shopifyOrders,
  };
}
