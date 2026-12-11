import {
  type WooOrderRevenueRow,
  dedupeWooOrdersById,
  filterWooOrdersForRevenue,
} from "../_shared/wooRevenue.ts";
import type { DashboardDb } from "./http.ts";

/** The client's WooCommerce sites and the window's revenue orders. */
export type WooResult = { sites: Array<WooSite>; orders: Array<WooOrder> };

/** A social_media_wordpress_sites row with WooCommerce on. */
type WooSite = { id: string } & Record<string, unknown>;

/** A woocommerce_orders row as the dashboard reads it. */
type WooOrder = WooOrderRevenueRow & { id?: string };

/** The order date columns a revenue window may match. */
type WooDateColumn = "date_created" | "date_paid" | "date_completed";

const ORDER_COLUMNS =
  "id, total, status, date_created, date_completed, date_paid, customer_email, customer_first_name, customer_last_name, line_items, order_number, currency, attribution";

const PAGE_SIZE = 1000;

const MAX_PAGES = 50;

/**
 * The client's active WooCommerce sites and their orders created, paid or
 * completed in the window, deduped and kept to revenue orders. Sites are
 * found by client only: a shared-agency client's sites may live on the
 * agency's home tenant while the dashboard row is on another tenant.
 */
export async function loadWoo(
  supabase: DashboardDb,
  clientId: string | null,
  wooRange: { start: string | null; end: string | null },
): Promise<WooResult> {
  const result: WooResult = { sites: [], orders: [] };
  if (!clientId) {
    return result;
  }
  const { data: sites } = await supabase
    .from("social_media_wordpress_sites")
    .select("id, site_name, site_url, woo_last_sync_at")
    .eq("client_id", clientId)
    .eq("woocommerce_enabled", true)
    .eq("is_active", true);
  result.sites = sites || [];
  const siteIds = result.sites.map((s) => s.id);
  if (siteIds.length === 0) {
    return result;
  }

  const merged = dedupeWooOrdersById([
    ...(await fetchOrdersByColumn(supabase, siteIds, wooRange, "date_created")),
    ...(await fetchOrdersByColumn(supabase, siteIds, wooRange, "date_paid")),
    ...(await fetchOrdersByColumn(
      supabase,
      siteIds,
      wooRange,
      "date_completed",
    )),
  ]);
  result.orders =
    wooRange.start && wooRange.end
      ? filterWooOrdersForRevenue(merged, {
          start: wooRange.start,
          end: wooRange.end,
        })
      : merged;
  return result;
}

/** The sites' orders whose `column` falls in the window, newest first, up to 50 pages. */
async function fetchOrdersByColumn(
  supabase: DashboardDb,
  siteIds: Array<string>,
  wooRange: { start: string | null; end: string | null },
  column: WooDateColumn,
): Promise<Array<WooOrder>> {
  const collected: Array<WooOrder> = [];
  if (!wooRange.start || !wooRange.end) {
    return collected;
  }
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const { data: batch, error } = await supabase
      .from("woocommerce_orders")
      .select(ORDER_COLUMNS)
      .in("site_id", siteIds)
      .gte(column, wooRange.start)
      .lte(column, wooRange.end)
      .not(column, "is", null)
      .order(column, { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error(`Error fetching woocommerce orders by ${column}:`, error);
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
