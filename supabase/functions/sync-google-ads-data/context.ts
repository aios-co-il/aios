import type { Database } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

export const SOURCE = "sync-google-ads-data";

/** Clients of this function; crm_tables settings are free-form JSON. */
export type SyncDb = DbClient;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** A JSON response with the CORS headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** The OAuth client and Ads developer token, read when used. */
export function googleConfig() {
  return {
    developerToken: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN") || "",
    clientId: Deno.env.get("GOOGLE_CLIENT_ID") || "",
    clientSecret: Deno.env.get("GOOGLE_CLIENT_SECRET") || "",
  };
}

/** The caller's client (RLS applies) and the service-role client for writes. */
export function requestClients(req: Request): {
  supabase: SyncDb;
  supabaseAdmin: SyncDb;
} {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const supabase = createClient<Database>(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      // A missing header stays null, as before, so the user lookup fails with 401.
      global: {
        headers: { Authorization: req.headers.get("Authorization") as string },
      },
    },
  );
  // Tables can belong to another tenant than the requester, so writes bypass RLS.
  const supabaseAdmin = createClient<Database>(
    url,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  return { supabase, supabaseAdmin };
}
