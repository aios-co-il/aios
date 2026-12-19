import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Database } from "../_shared/database.types.ts";

/** Generated database contract shared by the caller and service clients. */
export type AdsDb = DbClient;

/** The settings JSON of a Google Ads connection. */
export type AdsSettings = {
  refresh_token?: string;
  expires_at?: string;
  connected_at?: string;
  google_email?: string;
  needs_reauth?: boolean;
  last_auth_error?: string;
  last_auth_error_at?: string;
  [key: string]: unknown;
};

/** A tenant_integrations row of type google_ads. */
export type AdsIntegration = {
  id: string;
  user_id?: string;
  api_key?: string | null;
  settings?: AdsSettings | null;
};

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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
    clientId: Deno.env.get("GOOGLE_CLIENT_ID") || "",
    clientSecret: Deno.env.get("GOOGLE_CLIENT_SECRET") || "",
    developerToken: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN") || "",
  };
}

/** Service-role client, used where RLS would hide other tenants' shared connections. */
export function adminClient(): AdsDb {
  return createClient<Database>(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

/** Client that acts as the caller, so RLS applies. */
export function callerClient(authorization: string | null): AdsDb {
  return createClient<Database>(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    // A missing header stays null, as before, so the user lookup fails with 401.
    { global: { headers: { Authorization: authorization as string } } },
  );
}
