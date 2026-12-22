import { z } from "npm:zod@3.25.76";
import type { Json, TablesInsert } from "../_shared/database.types.ts";
import { amount } from "./provider-fields.ts";
import { extractWooOrderAttribution } from "../_shared/wooAttribution.ts";

const orderSchema = z.object({
  id: z.number().int().positive(),
  number: z.string().nullish(),
  status: z.string().nullish(),
  currency: z.string().nullish(),
  total: amount,
  subtotal: amount,
  total_tax: amount,
  shipping_total: amount,
  discount_total: amount,
  customer_id: z.number().nullish(),
  payment_method: z.string().nullish(),
  payment_method_title: z.string().nullish(),
  date_created: z.string().nullish(),
  date_modified: z.string().nullish(),
  date_completed: z.string().nullish(),
  date_paid: z.string().nullish(),
});

const billingFields = z
  .object({
    email: z.string().optional().catch(undefined),
    first_name: z.string().optional().catch(undefined),
    last_name: z.string().optional().catch(undefined),
    phone: z.string().optional().catch(undefined),
  })
  .catch({});

const metadataFields = z
  .array(
    z.object({
      key: z.string().optional().catch(undefined),
      value: z.unknown(),
    }),
  )
  .nullish();

/** A woocommerce_orders row for one order from the WooCommerce REST API. */
export function mapOrderRow(tenant_id: string, siteId: string, value: Json) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a WooCommerce order object");
  }

  const order = orderSchema.parse(value);
  const billing = billingFields.parse(value.billing);
  const metadata = metadataFields.parse(value.meta_data);

  return {
    tenant_id,
    site_id: siteId,
    woo_order_id: order.id,
    order_number: String(order.number || order.id),
    status: order.status,
    currency: order.currency,
    total: order.total || 0,
    subtotal: order.subtotal || 0,
    total_tax: order.total_tax || 0,
    shipping_total: order.shipping_total || 0,
    discount_total: order.discount_total || 0,
    customer_id: order.customer_id || null,
    customer_email: billing.email || null,
    customer_first_name: billing.first_name || null,
    customer_last_name: billing.last_name || null,
    customer_phone: billing.phone || null,
    billing: value.billing ?? {},
    shipping: value.shipping ?? {},
    line_items: value.line_items ?? [],
    payment_method: order.payment_method || null,
    payment_method_title: order.payment_method_title || null,
    date_created: order.date_created || null,
    date_modified: order.date_modified || null,
    date_completed: order.date_completed || null,
    date_paid: order.date_paid || null,
    attribution: (() => {
      const value = extractWooOrderAttribution(metadata ?? undefined);

      return value ? { ...value } : null;
    })(),
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  } satisfies TablesInsert<"woocommerce_orders">;
}

/** Within one tenant/site sync, later rows refresh an order and its attribution. */
export function mergeOrdersById(orders: Array<Json>) {
  const map = new Map<Json | undefined, Json>();
  for (const order of orders) {
    const id =
      order !== null && typeof order === "object" && !Array.isArray(order)
        ? order.id
        : undefined;
    map.set(id, order);
  }

  return Array.from(map.values());
}
