import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { ShopifyClient } from "../_shared/shopify/api.ts";
import { shopifyFetchAll } from "../_shared/shopify/api.ts";
import { mapShopifyOrderRow } from "./map-shopify-order.ts";
import { mergeOrdersByShopifyId } from "./merge-orders.ts";
import { upsertChunks } from "./upsert-chunks.ts";

const RECENT_ORDER_BACKFILL_DAYS = 21;

export async function syncShopifyOrdersForStore(
  supabase: ReturnType<typeof createClient>,
  client: ShopifyClient,
  tenant_id: string,
  storeId: string,
  updatedAtMin: string,
) {
  const orders = await shopifyFetchAll<Record<string, unknown>>(
    client,
    "orders.json",
    "orders",
    { status: "any", updated_at_min: updatedAtMin, order: "updated_at asc" },
  );

  let allOrders = [...orders];
  try {
    const afterDate = new Date();
    afterDate.setDate(afterDate.getDate() - RECENT_ORDER_BACKFILL_DAYS);
    const recent = await shopifyFetchAll<Record<string, unknown>>(
      client,
      "orders.json",
      "orders",
      {
        status: "any",
        created_at_min: afterDate.toISOString(),
        order: "created_at desc",
      },
      40,
    );
    allOrders = mergeOrdersByShopifyId([...allOrders, ...recent]);
  } catch (recentErr: unknown) {
    const message =
      recentErr instanceof Error ? recentErr.message : String(recentErr);
    console.warn(
      `[shopify-sync] recent-order backfill skipped for ${storeId}:`,
      message,
    );
  }

  const orderRows = allOrders.map((order) =>
    mapShopifyOrderRow(tenant_id, storeId, order),
  );
  await upsertChunks(
    supabase,
    "shopify_orders",
    orderRows,
    "store_id,shopify_order_id",
  );
  return orderRows.length;
}
