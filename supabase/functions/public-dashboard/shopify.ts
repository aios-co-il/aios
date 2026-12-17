import {
  type ShopifyOrderRevenueRow,
  dedupeShopifyOrdersById,
  filterShopifyOrdersForRevenue,
} from "../_shared/shopify/order-revenue.ts";
import type { DashboardDb } from "./http.ts";

/** The client's Shopify stores and the window's revenue orders. */
export type ShopifyResult = {
  stores: Array<ShopifyStore>;
  orders: Array<ShopifyOrder>;
};

type ShopifyStore = { id: string } & Record<string, unknown>;

type ShopifyOrder = ShopifyOrderRevenueRow & { id?: string };

type ShopifyDateColumn = "date_created" | "date_paid" | "date_completed";

const ORDER_COLUMNS =
  "id, total, financial_status, status, date_created, date_completed, date_paid, customer_email, customer_first_name, customer_last_name, line_items, order_number, currency, attribution";

const PAGE_SIZE = 1000;

const MAX_PAGES = 50;

/**
 * Active Shopify stores for the client and paid orders in the window, deduped
 * and filtered to revenue financial statuses.
 */
export async function loadShopify(
  supabase: DashboardDb,
  clientId: string | null,
  range: { start: string | null; end: string | null },
): Promise<ShopifyResult> {
  const result: ShopifyResult = { stores: [], orders: [] };
  if (!clientId) {
    return result;
  }
  // tenant-scope: share dashboard scoped by client_id (mirrors public-dashboard/woo.ts)
  const { data: stores } = await supabase
    .from("shopify_stores")
    .select("id, store_name, shop_domain, last_sync_at")
    .eq("client_id", clientId)
    .eq("is_active", true);
  result.stores = stores || [];
  const storeIds = result.stores.map((s) => s.id);
  if (storeIds.length === 0) {
    return result;
  }

  const merged = dedupeShopifyOrdersById([
    ...(await fetchOrdersByColumn(supabase, storeIds, range, "date_created")),
    ...(await fetchOrdersByColumn(supabase, storeIds, range, "date_paid")),
    ...(await fetchOrdersByColumn(supabase, storeIds, range, "date_completed")),
  ]);
  result.orders =
    range.start && range.end
      ? filterShopifyOrdersForRevenue(merged, {
          start: range.start,
          end: range.end,
        })
      : merged;
  return result;
}

async function fetchOrdersByColumn(
  supabase: DashboardDb,
  storeIds: Array<string>,
  range: { start: string | null; end: string | null },
  column: ShopifyDateColumn,
): Promise<Array<ShopifyOrder>> {
  const collected: Array<ShopifyOrder> = [];
  if (!range.start || !range.end) {
    return collected;
  }
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    // tenant-scope: orders limited to store ids resolved for this client
    const { data: batch, error } = await supabase
      .from("shopify_orders")
      .select(ORDER_COLUMNS)
      .in("store_id", storeIds)
      .gte(column, range.start)
      .lte(column, range.end)
      .not(column, "is", null)
      .order(column, { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error(`Error fetching shopify orders by ${column}:`, error);
      break;
    }
    if (!batch || batch.length === 0) {
      break;
    }
    collected.push(...batch);
    if (batch.length < PAGE_SIZE) {
      break;
    }
  }
  return collected;
}
