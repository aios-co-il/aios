import { z } from "npm:zod@3.25.76";
import type { Json, TablesInsert } from "../_shared/database.types.ts";
import { amount } from "./provider-fields.ts";

const customerSchema = z.object({
  id: z.number().int().positive(),
  email: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  username: z.string().nullish(),
  role: z.string().nullish(),
  orders_count: z.number().nullish(),
  total_spent: amount,
  avatar_url: z.string().nullish(),
});

/** Validate customer scalar fields and retain provider address JSON only at storage. */
export function mapCustomerRow(
  tenant_id: string,
  site_id: string,
  value: Json,
): TablesInsert<"woocommerce_customers"> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a WooCommerce customer object");
  }

  const c = customerSchema.parse(value);

  return {
    tenant_id,
    site_id,
    woo_customer_id: c.id,
    email: c.email,
    first_name: c.first_name,
    last_name: c.last_name,
    username: c.username,
    role: c.role,
    orders_count: c.orders_count || 0,
    total_spent: c.total_spent || 0,
    avatar_url: c.avatar_url || null,
    billing: value.billing ?? {},
    shipping: value.shipping ?? {},
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
