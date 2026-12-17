import { corsHeaders } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { connectStore, disconnectStore } from "./store-actions.ts";
import { testStoreConnection } from "./test-action.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = serviceClient();
    const { data: authData, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !authData.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const userId = authData.user.id;

    if (body.action === "connect") {
      return await connectStore(admin, userId, body);
    }
    if (body.action === "disconnect") {
      return await disconnectStore(admin, userId, body.store_id);
    }
    if (body.action === "test") {
      return await testStoreConnection(admin, userId, body);
    }
    return new Response(JSON.stringify({ error: "unsupported_action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    if (err instanceof Response) {
      return err;
    }
    console.error("[manage-shopify-store]", err);
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
