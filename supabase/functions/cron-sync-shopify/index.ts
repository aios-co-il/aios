import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** Hourly Shopify sync for stores with sync_enabled = true (pg_cron companion). */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    // tenant-scope: hourly job lists all sync_enabled stores; sync-shopify-data scopes per store.tenant_id.
    const { data: stores, error } = await supabase
      .from("shopify_stores")
      .select("id, tenant_id, shop_domain")
      .eq("is_active", true)
      .eq("sync_enabled", true);

    if (error) {
      throw error;
    }

    if (!stores || stores.length === 0) {
      return new Response(
        JSON.stringify({ message: "No stores to sync", stores_count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: syncResult, error: syncError } =
      await supabase.functions.invoke("sync-shopify-data", { body: {} });

    if (syncError) {
      throw syncError;
    }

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
    console.error("[cron-sync-shopify] Error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
