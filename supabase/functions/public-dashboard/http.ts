import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The service-role client every public-dashboard read and write uses. */
export type DashboardDb = ReturnType<typeof createServiceClient>;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/** A service-role client; the share token is the only credential a viewer has. */
export function createServiceClient() {
  // createClient throws on an empty URL or key, as it did on a missing one.
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return createClient(supabaseUrl, serviceKey);
}

/** A JSON response with the CORS headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
