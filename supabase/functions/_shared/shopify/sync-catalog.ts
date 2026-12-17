import { fetchAllPages } from "./admin-api.ts";
import type { DbClient } from "../supabase-clients.ts";

const UPSERT_CHUNK = 50;

async function upsertChunks(
  supabase: DbClient,
  table: string,
  rows: Array<Record<string, unknown>>,
  onConflict: string,
) {
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const chunk = rows.slice(i, i + UPSERT_CHUNK);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) {
      throw error;
    }
  }
}

export async function syncShopifyCatalog(
  supabase: DbClient,
  tenant_id: string,
  storeId: string,
  shop_domain: string,
  token: string,
  updatedAtMin: string,
  lastSyncAt: string | null,
): Promise<{ products: number; customers: number }> {
  const products = await fetchAllPages<Record<string, unknown>>(
    shop_domain,
    token,
    "/products.json",
    "products",
    { updated_at_min: updatedAtMin },
  );
  const productRows = products.map((product) => {
    const variant = (product.variants as Array<Record<string, unknown>>)?.[0];
    const syncedAt = new Date().toISOString();
    return {
      tenant_id,
      store_id: storeId,
      shopify_product_id: product.id,
      title: product.title,
      handle: product.handle,
      status: product.status,
      product_type: product.product_type,
      vendor: product.vendor,
      sku: variant?.sku ?? null,
      price: variant?.price ? parseFloat(String(variant.price)) : null,
      compare_at_price: variant?.compare_at_price
        ? parseFloat(String(variant.compare_at_price))
        : null,
      inventory_quantity: (variant?.inventory_quantity as number) ?? null,
      total_sales: 0,
      images: product.images || [],
      raw_data: product,
      synced_at: syncedAt,
      updated_at: syncedAt,
    };
  });
  await upsertChunks(
    supabase,
    "shopify_products",
    productRows,
    "store_id,shopify_product_id",
  );

  const customerMaxPages = lastSyncAt ? 1 : 5;
  const customers = await fetchAllPages<Record<string, unknown>>(
    shop_domain,
    token,
    "/customers.json",
    "customers",
    { updated_at_min: updatedAtMin },
    customerMaxPages,
  );
  const customerRows = customers.map((customer) => {
    const syncedAt = new Date().toISOString();
    return {
      tenant_id,
      store_id: storeId,
      shopify_customer_id: customer.id,
      email: customer.email,
      first_name: customer.first_name,
      last_name: customer.last_name,
      phone: customer.phone,
      orders_count: customer.orders_count ?? 0,
      total_spent: customer.total_spent
        ? parseFloat(String(customer.total_spent))
        : 0,
      raw_data: customer,
      synced_at: syncedAt,
      updated_at: syncedAt,
    };
  });
  await upsertChunks(
    supabase,
    "shopify_customers",
    customerRows,
    "store_id,shopify_customer_id",
  );

  return { products: productRows.length, customers: customerRows.length };
}
