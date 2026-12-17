import { corsHeaders } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

/**
 * Cron job: sync all Shopify stores with sync_enabled = true and is_active = true.
 * Schedule via pg_cron (mirror cron-sync-woocommerce).
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = serviceClient();

  try {
    console.log("[cron-sync-shopify] Starting hourly sync...");

    const { data: stores, error } = await supabase
      .from("shopify_stores")
      .select("id, tenant_id, shop_domain, store_name")
      .eq("is_active", true)
      .eq("sync_enabled", true);

    if (error) {
      throw error;
    }

    if (!stores || stores.length === 0) {
      console.log("[cron-sync-shopify] No stores to sync");
      return new Response(
        JSON.stringify({ message: "No stores to sync", stores_count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    console.log(`[cron-sync-shopify] Found ${stores.length} stores to sync`);

    const { data: syncResult, error: syncError } =
      await supabase.functions.invoke("sync-shopify-data", { body: {} });

    if (syncError) {
      throw syncError;
    }

    console.log("[cron-sync-shopify] Sync completed:", syncResult);

    return new Response(
      JSON.stringify({
        success: true,
        stores_count: stores.length,
        result: syncResult,
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[cron-sync-shopify] Error:", error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
