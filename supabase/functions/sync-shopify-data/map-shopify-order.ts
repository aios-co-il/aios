import { extractShopifyOrderAttribution } from "../_shared/shopify/shopifyAttribution.ts";

export function mapShopifyOrderRow(
  tenant_id: string,
  storeId: string,
  order: Record<string, unknown>,
) {
  const financial = String(order.financial_status || "");
  const processedAt = order.processed_at ? String(order.processed_at) : null;
  const createdAt = order.created_at ? String(order.created_at) : null;
  const datePaid =
    financial === "paid" || financial === "partially_paid" ? processedAt : null;
  const billing = (order.billing_address as Record<string, unknown>) || {};
  const customer = (order.customer as Record<string, unknown>) || {};

  return {
    tenant_id,
    store_id: storeId,
    shopify_order_id: Number(order.id),
    order_number: order.name
      ? String(order.name)
      : String(order.order_number || order.id),
    status: financial || String(order.cancelled_at ? "cancelled" : "open"),
    financial_status: financial || null,
    fulfillment_status: order.fulfillment_status
      ? String(order.fulfillment_status)
      : null,
    currency: order.currency ? String(order.currency) : null,
    total: parseFloat(String(order.total_price || 0)) || 0,
    subtotal: parseFloat(String(order.subtotal_price || 0)) || 0,
    total_tax: parseFloat(String(order.total_tax || 0)) || 0,
    shipping_total:
      parseFloat(
        String(
          (
            order.total_shipping_price_set as {
              shop_money?: { amount?: string };
            }
          )?.shop_money?.amount || 0,
        ),
      ) || 0,
    discount_total: parseFloat(String(order.total_discounts || 0)) || 0,
    customer_id: customer.id ? Number(customer.id) : null,
    customer_email: order.email ? String(order.email) : null,
    customer_first_name: billing.first_name
      ? String(billing.first_name)
      : customer.first_name
        ? String(customer.first_name)
        : null,
    customer_last_name: billing.last_name
      ? String(billing.last_name)
      : customer.last_name
        ? String(customer.last_name)
        : null,
    customer_phone: billing.phone ? String(billing.phone) : null,
    billing,
    shipping: (order.shipping_address as Record<string, unknown>) || {},
    line_items: order.line_items || [],
    payment_method: order.gateway ? String(order.gateway) : null,
    payment_method_title: order.payment_gateway_names
      ? (order.payment_gateway_names as Array<string>).join(", ")
      : null,
    date_created: createdAt,
    date_modified: order.updated_at ? String(order.updated_at) : null,
    date_completed: order.closed_at ? String(order.closed_at) : null,
    date_paid: datePaid,
    attribution: extractShopifyOrderAttribution({
      landing_site: order.landing_site ? String(order.landing_site) : null,
      referring_site: order.referring_site
        ? String(order.referring_site)
        : null,
      note_attributes: order.note_attributes as Array<{
        name?: string;
        value?: string;
      }>,
    }),
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
