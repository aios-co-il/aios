import { fetchAllPages } from "./admin-api.ts";
import { syncShopifyCatalog } from "./sync-catalog.ts";
import { mapShopifyOrderRow, type ShopifyRestOrder } from "./order-map.ts";
import type { DbClient } from "../supabase-clients.ts";

const UPSERT_CHUNK = 50;
const FUNCTION_VERSION = "1.0.0";

export type ShopifyStoreRow = {
  id: string;
  tenant_id: string;
  shop_domain: string;
  last_sync_at: string | null;
};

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

/** Sync one store's orders, products and customers; returns a summary or error. */
export async function syncOneShopifyStore(
  supabase: DbClient,
  store: ShopifyStoreRow,
  token: string,
): Promise<Record<string, unknown>> {
  const { id: storeId, tenant_id, shop_domain } = store;

  const { data: logEntry, error: logErr } = await supabase
    .from("shopify_sync_log")
    .insert({
      tenant_id,
      store_id: storeId,
      status: "running",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (logErr) {
    console.warn(`[shopify-sync] sync_log insert failed: ${logErr.message}`);
  }
  const logId = logEntry?.id;

  let ordersCount = 0;
  let productsCount = 0;
  let customersCount = 0;

  try {
    const fallbackDate = new Date();
    fallbackDate.setDate(fallbackDate.getDate() - 30);
    const sinceDate = store.last_sync_at
      ? new Date(new Date(store.last_sync_at).getTime() - 60 * 60 * 1000)
      : fallbackDate;
    const updatedAtMin = sinceDate.toISOString();
    console.log(
      `[shopify-sync] v${FUNCTION_VERSION} store ${storeId} since ${updatedAtMin}`,
    );

    const orders = await fetchAllPages<Record<string, unknown>>(
      shop_domain,
      token,
      "/orders.json",
      "orders",
      { status: "any", updated_at_min: updatedAtMin },
    );
    const orderRows = orders.map((order) =>
      mapShopifyOrderRow(tenant_id, storeId, order as ShopifyRestOrder),
    );
    await upsertChunks(
      supabase,
      "shopify_orders",
      orderRows,
      "store_id,shopify_order_id",
    );
    ordersCount = orderRows.length;

    const catalog = await syncShopifyCatalog(
      supabase,
      tenant_id,
      storeId,
      shop_domain,
      token,
      updatedAtMin,
      store.last_sync_at,
    );
    productsCount = catalog.products;
    customersCount = catalog.customers;

    const syncedAt = new Date().toISOString();
    await supabase
      .from("shopify_stores")
      .update({
        last_sync_at: syncedAt,
        updated_at: syncedAt,
      })
      .eq("id", storeId);

    if (logId) {
      await supabase
        .from("shopify_sync_log")
        .update({
          status: "success",
          orders_synced: ordersCount,
          products_synced: productsCount,
          customers_synced: customersCount,
          finished_at: syncedAt,
        })
        .eq("id", logId);
    }

    return {
      store_id: storeId,
      shop_domain,
      orders_synced: ordersCount,
      products_synced: productsCount,
      customers_synced: customersCount,
    };
  } catch (storeError: unknown) {
    const message =
      storeError instanceof Error ? storeError.message : String(storeError);
    console.error(`Error syncing store ${storeId}:`, storeError);
    if (logId) {
      await supabase
        .from("shopify_sync_log")
        .update({
          status: "error",
          error_message: message,
          orders_synced: ordersCount,
          products_synced: productsCount,
          customers_synced: customersCount,
          finished_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }
    return { store_id: storeId, error: message };
  }
}
