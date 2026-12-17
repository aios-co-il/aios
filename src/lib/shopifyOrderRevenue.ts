/** Shopify revenue helpers — align with paid order totals for dashboard cards. */

export const SHOPIFY_REVENUE_STATUSES = ["paid", "partially_paid"] as const;

export type ShopifyOrderRevenueRow = {
  id?: string;
  total?: number | string | null;
  status?: string | null;
  financial_status?: string | null;
  date_created?: string | null;
  date_completed?: string | null;
  date_paid?: string | null;
};

export function shopifyOrderRevenueTimestamp(
  order: ShopifyOrderRevenueRow,
): string | null {
  return order.date_paid || order.date_completed || order.date_created || null;
}

export function isShopifyRevenueStatus(order: ShopifyOrderRevenueRow): boolean {
  const status = (order.financial_status || order.status || "").toLowerCase();
  return SHOPIFY_REVENUE_STATUSES.includes(
    status as (typeof SHOPIFY_REVENUE_STATUSES)[number],
  );
}

export function isShopifyOrderInRevenueRange(
  order: ShopifyOrderRevenueRow,
  range: { start: string; end: string },
): boolean {
  const ts = shopifyOrderRevenueTimestamp(order);
  if (!ts) {
    return false;
  }
  const t = new Date(ts).getTime();
  return (
    t >= new Date(range.start).getTime() && t <= new Date(range.end).getTime()
  );
}

export function filterShopifyOrdersForRevenue(
  orders: Array<ShopifyOrderRevenueRow>,
  range: { start: string; end: string } | null,
): Array<ShopifyOrderRevenueRow> {
  const valid = orders.filter((o) => isShopifyRevenueStatus(o));
  if (!range) {
    return valid;
  }
  return valid.filter((o) => isShopifyOrderInRevenueRange(o, range));
}

export function sumShopifyRevenue(
  orders: Array<ShopifyOrderRevenueRow>,
): number {
  return orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
}

export function dedupeShopifyOrdersById<T extends { id?: string }>(
  orders: Array<T>,
): Array<T> {
  const map = new Map<string, T>();
  for (const order of orders) {
    const key = order.id ? String(order.id) : JSON.stringify(order);
    map.set(key, order);
  }
  return Array.from(map.values());
}
