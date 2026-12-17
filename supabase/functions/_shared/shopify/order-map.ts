import { extractShopifyOrderAttribution } from "./attribution.ts";

/** Financial statuses that count toward gross revenue (paid capture). */
export const SHOPIFY_REVENUE_FINANCIAL_STATUSES = [
  "paid",
  "partially_paid",
] as const;

export type ShopifyRestOrder = {
  id: number;
  order_number?: number;
  name?: string;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  cancelled_at?: string | null;
  closed_at?: string | null;
  currency?: string;
  total_price?: string;
  subtotal_price?: string;
  total_tax?: string;
  total_discounts?: string;
  total_shipping_price_set?: { shop_money?: { amount?: string } };
  customer?: { id?: number };
  email?: string;
  phone?: string;
  billing_address?: Record<string, unknown>;
  shipping_address?: Record<string, unknown>;
  line_items?: Array<unknown>;
  payment_gateway_names?: Array<string>;
  created_at?: string;
  updated_at?: string;
  processed_at?: string | null;
  landing_site?: string | null;
  referring_site?: string | null;
  source_name?: string | null;
  note_attributes?: Array<{ name?: string; value?: string }>;
};

export function shopifyOrderStatus(order: ShopifyRestOrder): string {
  if (order.cancelled_at) {
    return "cancelled";
  }
  if (order.closed_at) {
    return "closed";
  }
  return "open";
}

export function isShopifyRevenueFinancialStatus(
  financialStatus?: string | null,
): boolean {
  return SHOPIFY_REVENUE_FINANCIAL_STATUSES.includes(
    (financialStatus ||
      "") as (typeof SHOPIFY_REVENUE_FINANCIAL_STATUSES)[number],
  );
}

/** Maps a Shopify REST order into a shopify_orders upsert row. */
export function mapShopifyOrderRow(
  tenant_id: string,
  storeId: string,
  order: ShopifyRestOrder,
) {
  const billing = order.billing_address || {};
  const shipping = order.shipping_address || {};
  const shipped = order.total_shipping_price_set?.shop_money?.amount;
  const syncedAt = new Date().toISOString();
  return {
    tenant_id,
    store_id: storeId,
    shopify_order_id: order.id,
    order_number: String(order.order_number ?? order.name ?? order.id),
    status: shopifyOrderStatus(order),
    financial_status: order.financial_status ?? null,
    fulfillment_status: order.fulfillment_status ?? null,
    currency: order.currency ?? null,
    total: parseFloat(order.total_price || "0") || 0,
    subtotal: parseFloat(order.subtotal_price || "0") || 0,
    total_tax: parseFloat(order.total_tax || "0") || 0,
    total_discounts: parseFloat(order.total_discounts || "0") || 0,
    total_shipping: shipped ? parseFloat(shipped) || 0 : 0,
    customer_id: order.customer?.id ?? null,
    customer_email: order.email ?? null,
    customer_first_name:
      (billing as { first_name?: string }).first_name ?? null,
    customer_last_name: (billing as { last_name?: string }).last_name ?? null,
    customer_phone:
      order.phone ?? (billing as { phone?: string }).phone ?? null,
    billing,
    shipping,
    line_items: order.line_items || [],
    payment_method: order.payment_gateway_names?.[0] ?? null,
    date_created: order.created_at ?? null,
    date_modified: order.updated_at ?? null,
    date_paid: order.processed_at ?? null,
    date_completed: order.closed_at ?? null,
    attribution: extractShopifyOrderAttribution(order),
    raw_data: order,
    synced_at: syncedAt,
    updated_at: syncedAt,
  };
}
