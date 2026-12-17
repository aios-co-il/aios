import {
  getArray,
  getObject,
  getPath,
  getString,
} from "../_shared/provider-json.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withGoogleTokens } from "../_shared/google-oauth/integration-tokens.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  isCompleteRefusal,
  readTenantCompleteRequest,
} from "../_shared/google-oauth/connect-handoff.ts";
import {
  redirectHandoff,
  redirectHandoffError,
  UNKNOWN_TENANT_SLUG,
} from "../_shared/google-oauth/handoff-response.ts";
import {
  INVALID_STATE_ERROR,
  MISSING_CODE_ERROR,
} from "../_shared/google-oauth/handoff-contract.ts";
import {
  isConnectRefusal,
  readConnectRequest,
} from "../_shared/google-oauth/connect-request.ts";
import {
  claimedStateOrigin,
  oauthStateSecret,
  signOAuthState,
  verifyOAuthState,
} from "../_shared/google-oauth/oauth-state.ts";
import { userFacingMessage } from "../_shared/google-oauth/user-facing-error.ts";
import { storeSearchConsoleConnection } from "./store-connection.ts";
import { callbackUri } from "../_shared/google-oauth/exchange-code.ts";
import { refuseGscSitesAccess } from "./sites-access.ts";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // OAuth configuration
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");

  if (!clientId || !clientSecret) {
    console.error("Missing Google OAuth credentials");
    return new Response(
      JSON.stringify({ error: "Google OAuth credentials not configured" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // Handle OAuth initiation
  if (action === "authorize") {
    try {
      const connect = await readConnectRequest(req);
      if (isConnectRefusal(connect)) {
        return new Response(JSON.stringify({ error: connect.error }), {
          status: connect.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { addNew } = connect.state;

      // Google Search Console scopes (+ userinfo.email so we can identify the Google account)
      const scopes = [
        "https://www.googleapis.com/auth/webmasters.readonly",
        "https://www.googleapis.com/auth/userinfo.email",
      ].join(" ");

      const state = await signOAuthState(connect.state, oauthStateSecret());

      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", clientId);
      authUrl.searchParams.set(
        "redirect_uri",
        callbackUri("google-search-console-auth", "oauth_callback"),
      );
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", scopes);
      authUrl.searchParams.set("access_type", "offline");
      authUrl.searchParams.set("prompt", "consent");
      if (addNew) {
        authUrl.searchParams.set("login_hint", "");
      }
      authUrl.searchParams.set("state", state);

      return new Response(JSON.stringify({ authUrl: authUrl.toString() }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("Error generating auth URL:", error);
      return new Response(
        JSON.stringify({ error: "Failed to generate authorization URL" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }

  // Handle OAuth callback
  if (action === "oauth_callback") {
    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    async function getTenantSlug(tenantId: string): Promise<string> {
      const { data: tenant } = await supabase
        .from("tenants")
        .select("slug")
        .eq("id", tenantId)
        .single();
      return tenant?.slug || UNKNOWN_TENANT_SLUG;
    }

    const state = await verifyOAuthState(
      url.searchParams.get("state"),
      oauthStateSecret(),
    );
    if (!state?.tenantId) {
      return redirectHandoffError(
        "google-search-console-auth",
        claimedStateOrigin(url.searchParams.get("state") ?? ""),
        null,
        INVALID_STATE_ERROR,
      );
    }

    const tenantSlug = await getTenantSlug(state.tenantId);

    if (error) {
      return redirectHandoffError(
        "google-search-console-auth",
        state.origin,
        tenantSlug,
        error,
      );
    }

    if (!code) {
      return redirectHandoffError(
        "google-search-console-auth",
        state.origin,
        tenantSlug,
        MISSING_CODE_ERROR,
      );
    }

    return redirectHandoff(
      "google-search-console-auth",
      state,
      tenantSlug,
      code,
      url.searchParams.get("state") ?? "",
    );
  }

  // Finish a connect from the signed-in app (see connect-handoff.ts)
  if (action === "complete") {
    try {
      const request = await readTenantCompleteRequest(req);
      if (isCompleteRefusal(request)) {
        return new Response(JSON.stringify({ error: request.error }), {
          status: request.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await storeSearchConsoleConnection(
        request.code,
        request.tenantId,
        request.state.userId,
      );

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("Search Console complete failed:", error);
      return new Response(
        JSON.stringify({
          error: userFacingMessage(
            error,
            "Could not connect Google Search Console",
          ),
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }

  // Get Search Console sites
  if (action === "get_sites") {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    try {
      const { integrationId, clientId: seoClientId } = await req.json();

      const refusal = await refuseGscSitesAccess(
        authHeader,
        integrationId,
        seoClientId,
      );
      if (refusal) {
        return new Response(JSON.stringify({ error: refusal.error }), {
          status: refusal.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const supabase = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );

      const { data: storedIntegration, error: integrationError } =
        await supabase
          .from("tenant_integrations")
          .select("*")
          .eq("id", integrationId)
          .single();

      if (integrationError || !storedIntegration) {
        throw new Error("Integration not found");
      }
      const [integration] = await withGoogleTokens(serviceClient(), [
        storedIntegration,
      ]);

      let accessToken = integration.api_key;
      const settings = getObject(integration.settings);
      const ownerEmail = settings?.google_email || null;

      const refreshAccessToken = async (): Promise<{
        ok: boolean;
        reason?: string;
      }> => {
        if (!settings?.refresh_token) {
          return { ok: false, reason: "missing_refresh_token" };
        }
        const refreshResponse = await refreshGoogleAccessToken(
          { clientId, clientSecret },
          getString(settings, "refresh_token") || "",
        );
        const refreshData = refreshResponse.data;
        if (refreshData.access_token) {
          accessToken = refreshData.access_token;
          const newExpiresAt = new Date(
            Date.now() + Number(refreshData.expires_in) * 1000,
          ).toISOString();
          await supabase
            .from("tenant_integrations")
            .update({
              api_key: accessToken,
              settings: { ...settings, expires_at: newExpiresAt },
            })
            .eq("id", integrationId);
          return { ok: true };
        }
        return { ok: false, reason: refreshData.error || "refresh_failed" };
      };

      // Proactive refresh if expired
      const storedExpiresAt = settings?.expires_at;
      if (
        (typeof storedExpiresAt === "string" ||
          typeof storedExpiresAt === "number") &&
        storedExpiresAt &&
        new Date(storedExpiresAt) < new Date()
      ) {
        await refreshAccessToken();
      }

      const fetchSites = () =>
        fetch("https://www.googleapis.com/webmasters/v3/sites", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

      let sitesResponse = await fetchSites();
      let sitesData: unknown = await sitesResponse.json().catch(() => ({}));

      // If credentials invalid, try one forced refresh and retry once.
      const looksUnauthorized =
        sitesResponse.status === 401 ||
        getPath(sitesData, "error", "code") === 401 ||
        /invalid.*credential|invalid_grant|unauthorized/i.test(
          String(getPath(sitesData, "error", "message") || ""),
        );

      if (looksUnauthorized) {
        const refreshResult = await refreshAccessToken();
        if (refreshResult.ok) {
          sitesResponse = await fetchSites();
          sitesData = await sitesResponse.json().catch(() => ({}));
        } else {
          return new Response(
            JSON.stringify({
              sites: [],
              needs_reconnect: true,
              owner_email: ownerEmail,
              reason: refreshResult.reason || "token_revoked",
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }

      const sitesError = getPath(sitesData, "error");
      if (sitesError) {
        // Still failing after refresh -> reconnect required.
        const stillUnauthorized =
          getPath(sitesError, "code") === 401 ||
          /invalid.*credential|invalid_grant|unauthorized/i.test(
            String(getPath(sitesError, "message") || ""),
          );
        if (stillUnauthorized) {
          return new Response(
            JSON.stringify({
              sites: [],
              needs_reconnect: true,
              owner_email: ownerEmail,
              reason: "token_revoked",
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
        // Non-auth Google error (e.g. 403 insufficientPermissions / API not
        // enabled / quota). Do NOT crash with an opaque 500 — log the full error
        // for diagnosis and fall back to any previously cached site list so the
        // UI stays usable instead of looping on "reconnect".
        console.error(
          "GSC get_sites Google API error:",
          JSON.stringify(sitesError),
        );
        const cachedSites = settings?.available_sites;
        const cachedOnError = Array.isArray(cachedSites) ? cachedSites : [];
        return new Response(
          JSON.stringify({
            sites: cachedOnError,
            needs_reconnect: cachedOnError.length === 0,
            owner_email: ownerEmail,
            reason: "google_api_error",
            error_detail: getPath(sitesError, "message") || String(sitesError),
            error_code: getPath(sitesError, "code") ?? null,
            error_status: getPath(sitesError, "status") ?? null,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const sites = getArray(sitesData, "siteEntry").map((site) => ({
        siteUrl: getPath(site, "siteUrl"),
        permissionLevel: getPath(site, "permissionLevel"),
      }));

      // Cache the fresh list back into settings.available_sites so the UI can
      // fall back to it even if a future call fails.
      try {
        await supabase
          .from("tenant_integrations")
          .update({
            settings: { ...settings, available_sites: sites },
          })
          .eq("id", integrationId);
      } catch (_e) {
        /* non-fatal */
      }

      return new Response(JSON.stringify({ sites, owner_email: ownerEmail }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("Error fetching sites:", error);
      return new Response(
        JSON.stringify({ error: getString(error, "message") || String(error) }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }

  return new Response(JSON.stringify({ error: "Invalid action" }), {
    status: 400,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
