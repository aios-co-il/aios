import { corsHeaders } from "../_shared/cors.ts";
import { requireAuth } from "../_shared/security.ts";
import { authorizeSyncShopifyData } from "../_shared/shopify/sync-auth.ts";
import {
  syncOneShopifyStore,
  type ShopifyStoreRow,
} from "../_shared/shopify/sync-one-store.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

const FUNCTION_VERSION = "1.1.0";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = serviceClient();

  try {
    const body = await req.json().catch(() => ({}));
    const caller = await requireAuth(req);
    const scope = await authorizeSyncShopifyData(
      req,
      body || {},
      supabase,
      caller?.kind === "service"
        ? { kind: "service" }
        : caller?.kind === "user" && caller.userId
          ? { kind: "user", userId: caller.userId }
          : null,
    );
    if (scope instanceof Response) {
      return scope;
    }

    let storesQuery = supabase
      .from("shopify_stores")
      .select("id, tenant_id, shop_domain, last_sync_at")
      .eq("is_active", true)
      .eq("sync_enabled", true);

    if (scope.mode === "tenant") {
      storesQuery = storesQuery.eq("tenant_id", scope.tenantId);
      if (scope.storeId) {
        storesQuery = storesQuery.eq("id", scope.storeId);
      }
    }

    const { data: stores, error: storesError } = await storesQuery;
    if (storesError) {
      throw storesError;
    }
    if (!stores?.length) {
      return new Response(
        JSON.stringify({
          message: "No Shopify stores found",
          stores_processed: 0,
          version: FUNCTION_VERSION,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const summaries: Array<Record<string, unknown>> = [];
    for (const store of stores as Array<ShopifyStoreRow>) {
      // tenant-scope: store_id already scoped to authorized tenant in this handler
      const { data: secret, error: secretError } = await supabase
        .from("shopify_store_secrets")
        .select("admin_access_token")
        .eq("store_id", store.id)
        .eq("tenant_id", store.tenant_id)
        .maybeSingle();
      if (secretError) {
        throw secretError;
      }
      if (!secret?.admin_access_token) {
        summaries.push({
          store_id: store.id,
          error: "Missing Shopify credentials",
        });
        continue;
      }
      summaries.push(
        await syncOneShopifyStore(supabase, store, secret.admin_access_token),
      );
    }

    const first = summaries[0] || {};
    return new Response(
      JSON.stringify({
        success: !summaries.some((s) => s.error),
        version: FUNCTION_VERSION,
        stores_processed: summaries.length,
        orders_synced: first.orders_synced ?? 0,
        products_synced: first.products_synced ?? 0,
        customers_synced: first.customers_synced ?? 0,
        summaries,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("sync-shopify-data error:", error);
    return new Response(
      JSON.stringify({ error: message, version: FUNCTION_VERSION }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
