import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Service-role client; tenant_integrations settings are free-form JSON, so rows are typed below. */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no generated Database type for these tables
export type FbDb = SupabaseClient<any>;

/** A Facebook Page as /me/accounts lists it. */
export type FbPage = { id: string; name?: string; access_token?: string };

/** A tenant_integrations row of a Facebook connection. */
export type FbIntegration = {
  id: string;
  tenant_id: string;
  user_id?: string | null;
  api_key?: string | null;
  shared_from_integration_id?: string | null;
  settings?: { pages?: Array<FbPage>; [key: string]: unknown } | null;
};

/** What get_auth_url stores under facebook_oauth_state_<token>. */
export type OAuthStateValue = {
  user_id?: string | null;
  integration_type: string;
  frontend_redirect_uri?: string;
  redirect_uri?: string;
};

/** The Facebook Master App credentials. */
export type FbCredentials = { appId: string; appSecret: string };

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

export const GRAPH = "https://graph.facebook.com/v21.0";

/** A JSON response with the CORS headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** An HTML page for the browser redirect from Facebook. */
export function htmlResponse(html: string): Response {
  return new Response(html, { headers: { "Content-Type": "text/html" } });
}

/** The service-role client and the project URL the callback lives on. */
export function functionContext(): { supabase: FbDb; supabaseUrl: string } {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabase = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  return { supabase, supabaseUrl };
}

/** The one redirect_uri registered in the Facebook App: this function's callback. */
export function centralCallbackUrl(supabaseUrl: string): string {
  return `${supabaseUrl}/functions/v1/facebook-auth?action=oauth_callback`;
}

/** The Master App credentials from env, or null (logged) when either is missing. */
export function facebookCredentials(): FbCredentials | null {
  const appId = Deno.env.get("FACEBOOK_APP_ID");
  const appSecret = Deno.env.get("FACEBOOK_APP_SECRET");
  if (appId && appSecret) {
    return { appId, appSecret };
  }
  console.error("Facebook Master App credentials not configured");
  return null;
}
