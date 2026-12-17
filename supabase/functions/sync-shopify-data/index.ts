import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { syncOneShopifyStore } from "./sync-store.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const FUNCTION_VERSION = "1.0.0";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const body = await req.json().catch(() => ({}));
    const { store_id, tenant_id: bodyTenantId } = body || {};

    // tenant-scope: cron lists sync_enabled stores across tenants; syncOneShopifyStore scopes writes to store.tenant_id.
    let storesQuery = supabase
      .from("shopify_stores")
      .select("*")
      .eq("is_active", true);

    if (store_id) {
      storesQuery = storesQuery.eq("id", store_id);
      if (bodyTenantId) {
        storesQuery = storesQuery.eq("tenant_id", bodyTenantId);
      }
    } else if (bodyTenantId) {
      storesQuery = storesQuery.eq("tenant_id", bodyTenantId);
    } else {
      storesQuery = storesQuery.eq("sync_enabled", true);
    }

    const { data: stores, error: storesError } = await storesQuery;
    if (storesError) {
      throw storesError;
    }
    if (!stores || stores.length === 0) {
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
    for (const store of stores) {
      summaries.push(await syncOneShopifyStore(supabase, store));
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
    console.error("sync-shopify-data error:", message);
    return new Response(
      JSON.stringify({ error: message, version: FUNCTION_VERSION }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
