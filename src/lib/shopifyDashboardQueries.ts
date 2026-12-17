import { supabase } from "@/integrations/supabase/client";
import { summarizeGoogleAttributedWooOrders } from "@/lib/wooAttribution";
import { getWooDashboardDateRangeIso } from "@/lib/wooDashboardQueries";
import {
  dedupeShopifyOrdersById,
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
  type ShopifyOrderRevenueRow,
} from "@/lib/shopifyOrderRevenue";

export { getWooDashboardDateRangeIso as getShopifyDashboardDateRangeIso };

export const shopifyDashboardQueryKeys = {
  hasShopify: (clientId?: string | null) => ["has-shopify", clientId] as const,
  shopifySummaryPrefix: ["shopify-summary-for-totals"] as const,
  shopifyStores: (clientId?: string | null) =>
    ["shopify-stores-for-client", clientId] as const,
  shopifyOrdersPrefix: ["shopify-orders"] as const,
};

const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

async function fetchShopifyOrdersForColumnInRange(
  storeIds: Array<string>,
  column: "date_created" | "date_paid" | "date_completed",
  range: { start: string; end: string },
  select: string,
): Promise<Array<ShopifyOrderRevenueRow>> {
  const all: Array<ShopifyOrderRevenueRow> = [];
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
    const batch = (orders as Array<ShopifyOrderRevenueRow>) || [];
    if (batch.length === 0) {
      break;
    }
    all.push(...batch);
    if (batch.length < PAGE_SIZE) {
      break;
    }
  }
  return all;
}

export async function fetchShopifyOrdersInRange(
  storeIds: Array<string>,
  range: { start: string; end: string } | null,
  select = "id, total, status, financial_status, date_created, date_completed, date_paid, attribution",
): Promise<Array<ShopifyOrderRevenueRow>> {
  if (storeIds.length === 0) {
    return [];
  }
  if (!range) {
    return [];
  }

  const merged = dedupeShopifyOrdersById([
    ...(await fetchShopifyOrdersForColumnInRange(
      storeIds,
      "date_created",
      range,
      select,
    )),
    ...(await fetchShopifyOrdersForColumnInRange(
      storeIds,
      "date_paid",
      range,
      select,
    )),
    ...(await fetchShopifyOrdersForColumnInRange(
      storeIds,
      "date_completed",
      range,
      select,
    )),
  ]);

  return filterShopifyOrdersForRevenue(merged, range);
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
  return ((stores as unknown as Array<{ id: string }>) || []).map((s) => s.id);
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
  if (!clientId) {
    return empty;
  }

  const storeIds = await fetchShopifyStoreIdsForClient(clientId);
  if (storeIds.length === 0) {
    return empty;
  }

  const orders = await fetchShopifyOrdersInRange(storeIds, range);
  return {
    revenue: sumShopifyRevenue(orders),
    orders: orders.length,
    googlePaid: summarizeGoogleAttributedWooOrders(orders),
  };
}
