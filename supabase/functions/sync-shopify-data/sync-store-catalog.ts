import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { ShopifyClient } from "../_shared/shopify/api.ts";
import { shopifyFetchAll } from "../_shared/shopify/api.ts";
import {
  mapShopifyCustomerRow,
  mapShopifyProductRow,
} from "./map-catalog-rows.ts";
import { upsertChunks } from "./upsert-chunks.ts";

export async function syncShopifyCatalogForStore(
  supabase: ReturnType<typeof createClient>,
  client: ShopifyClient,
  tenant_id: string,
  storeId: string,
  updatedAtMin: string,
  lastSyncAt: string | null,
) {
  const products = await shopifyFetchAll<Record<string, unknown>>(
    client,
    "products.json",
    "products",
    { updated_at_min: updatedAtMin },
  );
  const productRows = products.map((product) =>
    mapShopifyProductRow(tenant_id, storeId, product),
  );
  await upsertChunks(
    supabase,
    "shopify_products",
    productRows,
    "store_id,shopify_product_id",
  );

  const customerMaxPages = lastSyncAt ? 1 : 5;
  const customers = await shopifyFetchAll<Record<string, unknown>>(
    client,
    "customers.json",
    "customers",
    { order: "updated_at desc" },
    customerMaxPages,
  );
  const customerRows = customers.map((customer) =>
    mapShopifyCustomerRow(tenant_id, storeId, customer),
  );
  await upsertChunks(
    supabase,
    "shopify_customers",
    customerRows,
    "store_id,shopify_customer_id",
  );

  return { products: productRows.length, customers: customerRows.length };
}
