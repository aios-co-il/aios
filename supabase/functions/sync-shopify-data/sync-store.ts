import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { shopifyClient } from "../_shared/shopify/api.ts";
import { syncShopifyCatalogForStore } from "./sync-store-catalog.ts";
import { syncShopifyOrdersForStore } from "./sync-store-orders.ts";

export async function syncOneShopifyStore(
  supabase: ReturnType<typeof createClient>,
  store: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const storeId = String(store.id);
  const tenant_id = String(store.tenant_id);
  const shop_domain = String(store.shop_domain);
  const admin_access_token = store.admin_access_token
    ? String(store.admin_access_token)
    : "";

  if (!admin_access_token) {
    return { store_id: storeId, error: "Missing Shopify credentials" };
  }

  const client = shopifyClient(shop_domain, admin_access_token);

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
    console.warn(
      `[shopify-sync] sync_log insert failed for ${storeId}:`,
      logErr.message,
    );
  }
  const logId = logEntry?.id;

  let ordersCount = 0;
  let productsCount = 0;
  let customersCount = 0;

  try {
    const lastSyncAt: string | null = (store.last_sync_at as string) || null;
    const fallbackDate = new Date();
    fallbackDate.setDate(fallbackDate.getDate() - 30);
    const sinceDate = lastSyncAt
      ? new Date(new Date(lastSyncAt).getTime() - 60 * 60 * 1000)
      : fallbackDate;
    const updatedAtMin = sinceDate.toISOString();

    ordersCount = await syncShopifyOrdersForStore(
      supabase,
      client,
      tenant_id,
      storeId,
      updatedAtMin,
    );
    const catalog = await syncShopifyCatalogForStore(
      supabase,
      client,
      tenant_id,
      storeId,
      updatedAtMin,
      lastSyncAt,
    );
    productsCount = catalog.products;
    customersCount = catalog.customers;

    const syncedAt = new Date().toISOString();
    await supabase
      .from("shopify_stores")
      .update({ last_sync_at: syncedAt, updated_at: syncedAt })
      .eq("id", storeId)
      .eq("tenant_id", tenant_id);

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
    console.error(`Error syncing store ${storeId}:`, message);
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
