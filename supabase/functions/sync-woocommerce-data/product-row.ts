import { z } from "npm:zod@3.25.76";
import type { Json, TablesInsert } from "../_shared/database.types.ts";
import { amount } from "./provider-fields.ts";

const productSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().nullish(),
  slug: z.string().nullish(),
  status: z.string().nullish(),
  type: z.string().nullish(),
  sku: z.string().nullish(),
  price: amount,
  regular_price: amount,
  sale_price: amount,
  stock_quantity: z.number().nullish(),
  stock_status: z.string().nullish(),
  total_sales: z.number().nullish(),
});

/** Validate product identifiers and scalar columns before persistence. */
export function mapProductRow(
  tenant_id: string,
  site_id: string,
  value: Json,
): TablesInsert<"woocommerce_products"> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a WooCommerce product object");
  }

  const p = productSchema.parse(value);

  return {
    tenant_id,
    site_id,
    woo_product_id: p.id,
    name: p.name,
    slug: p.slug,
    status: p.status,
    type: p.type,
    sku: p.sku || null,
    price: p.price || null,
    regular_price: p.regular_price || null,
    sale_price: p.sale_price || null,
    stock_quantity: p.stock_quantity ?? null,
    stock_status: p.stock_status,
    total_sales: p.total_sales || 0,
    categories: value.categories ?? [],
    images: value.images ?? [],
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
