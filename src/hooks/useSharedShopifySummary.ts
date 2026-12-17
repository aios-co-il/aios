import { useMemo } from "react";
import {
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
} from "@/lib/shopifyOrderRevenue";

export function useSharedShopifySummary(shopifyOrders: Array<unknown>) {
  return useMemo(() => {
    const valid = filterShopifyOrdersForRevenue(shopifyOrders, null);
    const revenue = sumShopifyRevenue(valid);
    const orderCount = valid.length;
    return { revenue, orderCount };
  }, [shopifyOrders]);
}
