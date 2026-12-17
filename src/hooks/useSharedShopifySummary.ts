import { useMemo } from "react";
import {
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
  type ShopifyOrderRevenueRow,
} from "@/lib/shopifyOrderRevenue";

export function useSharedShopifySummary(shopifyOrders: Array<unknown>) {
  return useMemo(() => {
    const valid = filterShopifyOrdersForRevenue(
      shopifyOrders as Array<ShopifyOrderRevenueRow>,
      null,
    );
    const revenue = sumShopifyRevenue(valid);
    const orderCount = valid.length;
    return { revenue, orderCount };
  }, [shopifyOrders]);
}
