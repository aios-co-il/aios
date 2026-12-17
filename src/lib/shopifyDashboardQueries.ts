import { supabase } from "@/integrations/supabase/client";
import {
  aggregateOrdersByAttribution,
  summarizeGoogleAttributedWooOrders,
} from "@/lib/wooAttribution";
import {
  dedupeShopifyOrdersById,
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
  type ShopifyOrderRevenueRow,
} from "@/lib/shopifyOrderRevenue";
import { getWooDashboardDateRangeIso } from "@/lib/wooDashboardQueries";

export { getWooDashboardDateRangeIso as getShopifyDashboardDateRangeIso };

const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

async function fetchShopifyOrdersForColumn(
  storeIds: Array<string>,
  column: "date_created" | "date_paid",
  range: { start: string; end: string },
  select: string,
): Promise<Array<Record<string, unknown>>> {
  const all: Array<Record<string, unknown>> = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const { data: orders, error } = await supabase
      .from("shopify_orders" as any)
      .select(select)
      .in("store_id", storeIds)
      .gte(column, range.start)
      .lte(column, range.end)
      .not(column, "is", null)
      .order(column, { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    const batch = (orders ?? []) as unknown as Array<Record<string, unknown>>;
    if (!batch.length) {
      break;
    }
    all.push(...batch);
    if (batch.length < PAGE_SIZE) {
      break;
    }
  }
  return all;
}

export async function fetchShopifyStoreIdsForClient(
  clientId: string,
): Promise<Array<string>> {
  const { data: stores, error } = await supabase
    .from("shopify_stores" as any)
    .select("id")
    .eq("client_id", clientId)
    .eq("is_active", true);
  if (error) {
    throw error;
  }
  return ((stores ?? []) as unknown as Array<{ id: string }>).map((s) => s.id);
}

export async function fetchShopifyOrdersInRange(
  storeIds: Array<string>,
  range: { start: string; end: string } | null,
  select = "id, total, financial_status, date_created, date_paid, attribution",
): Promise<Array<ShopifyOrderRevenueRow>> {
  if (!storeIds.length) {
    return [];
  }
  if (!range) {
    return [];
  }
  const merged = dedupeShopifyOrdersById([
    ...(await fetchShopifyOrdersForColumn(
      storeIds,
      "date_created",
      range,
      select,
    )),
    ...(await fetchShopifyOrdersForColumn(
      storeIds,
      "date_paid",
      range,
      select,
    )),
  ]) as Array<ShopifyOrderRevenueRow>;
  return filterShopifyOrdersForRevenue(merged, range);
}

export async function fetchShopifyDashboardSummary(
  clientId: string,
  range: { start: string; end: string },
): Promise<{
  revenue: number;
  orders: number;
  googlePaid: ReturnType<typeof summarizeGoogleAttributedWooOrders>;
}> {
  const empty = {
    revenue: 0,
    orders: 0,
    googlePaid: {
      paidOrders: 0,
      paidRevenue: 0,
      organicOrders: 0,
      organicRevenue: 0,
    },
  };
  const storeIds = await fetchShopifyStoreIdsForClient(clientId);
  if (!storeIds.length) {
    return empty;
  }
  const orders = await fetchShopifyOrdersInRange(storeIds, range);
  return {
    revenue: sumShopifyRevenue(orders),
    orders: orders.length,
    googlePaid: summarizeGoogleAttributedWooOrders(
      orders as unknown as Parameters<
        typeof summarizeGoogleAttributedWooOrders
      >[0],
    ),
  };
}

export async function fetchShopifyReportAttribution(
  clientId: string,
  range: { start: string; end: string } | null,
) {
  const storeIds = await fetchShopifyStoreIdsForClient(clientId);
  if (!storeIds.length) {
    return {
      orders: [],
      googlePaid: {
        paidOrders: 0,
        paidRevenue: 0,
        organicOrders: 0,
        organicRevenue: 0,
      },
      bySource: [],
    };
  }
  const orders = await fetchShopifyOrdersInRange(storeIds, range);
  return {
    orders,
    googlePaid: summarizeGoogleAttributedWooOrders(
      orders as unknown as Parameters<
        typeof summarizeGoogleAttributedWooOrders
      >[0],
    ),
    bySource: aggregateOrdersByAttribution(
      orders as unknown as Parameters<typeof aggregateOrdersByAttribution>[0],
    ),
  };
}
