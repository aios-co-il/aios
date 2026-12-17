/** Shopify revenue helpers — gross total on paid / partially paid orders. */

export const SHOPIFY_REVENUE_FINANCIAL_STATUSES = [
  "paid",
  "partially_paid",
] as const;

export type ShopifyOrderRevenueRow = {
  id?: string;
  total?: number | string | null;
  financial_status?: string | null;
  date_created?: string | null;
  date_paid?: string | null;
};

export function shopifyOrderRevenueTimestamp(
  order: ShopifyOrderRevenueRow,
): string | null {
  return order.date_paid || order.date_created || null;
}

export function isShopifyRevenueFinancialStatus(
  financialStatus?: string | null,
): boolean {
  return SHOPIFY_REVENUE_FINANCIAL_STATUSES.includes(
    (financialStatus ||
      "") as (typeof SHOPIFY_REVENUE_FINANCIAL_STATUSES)[number],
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
  const valid = orders.filter((o) =>
    isShopifyRevenueFinancialStatus(o.financial_status),
  );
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
