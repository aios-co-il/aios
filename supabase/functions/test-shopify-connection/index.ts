import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { shopifyClient, shopifyGetJson } from "../_shared/shopify/api.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const { store_id, tenant_id } = await req.json();
    if (!store_id || !tenant_id) {
      return new Response(
        JSON.stringify({ error: "store_id and tenant_id are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { data: store, error: storeError } = await supabase
      .from("shopify_stores")
      .select("id, shop_domain, admin_access_token, store_name")
      .eq("id", store_id)
      .eq("tenant_id", tenant_id)
      .single();

    if (storeError || !store) {
      return new Response(
        JSON.stringify({ success: false, error: "Store not found" }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const client = shopifyClient(store.shop_domain, store.admin_access_token);
    try {
      const shop = await shopifyGetJson<{
        shop: { name?: string; domain?: string };
      }>(client, "shop.json");
      return new Response(
        JSON.stringify({
          success: true,
          shop: {
            name: shop.shop?.name || store.store_name,
            domain: shop.shop?.domain || store.shop_domain,
          },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      return new Response(JSON.stringify({ success: false, error: message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ success: false, error: message }), {
      status: 500,
      headers: { ...crosHeaders, "Content-Type": "application/json" },
    });
  }
});
