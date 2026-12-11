import { withGoogleTokens } from "../../_shared/google-oauth/integration-tokens.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { DashboardDb } from "../http.ts";

/** The OAuth settings a stored GSC integration keeps. */
type GscTokenSettings = { expires_at?: string; refresh_token?: string };

/**
 * An access token from the tenants' five newest active GSC integrations,
 * refreshing (and saving) an expired one. Null when none yields a token.
 */
export async function resolveDashboardGscToken(
  supabase: DashboardDb,
  tenants: Array<string>,
): Promise<string | null> {
  const { data: storedIntegrations } = await supabase
    .from("tenant_integrations")
    .select("id, api_key, settings")
    .eq("integration_type", "google_search_console")
    .eq("is_active", true)
    .in("tenant_id", tenants)
    .order("updated_at", { ascending: false })
    .limit(5);
  const integrations = await withGoogleTokens(
    serviceClient(),
    storedIntegrations ?? [],
  );

  for (const integration of integrations || []) {
    try {
      const tok = await freshToken(supabase, integration);
      if (tok) {
        return tok;
      }
    } catch (e) {
      console.error(
        "Error preparing GSC token for multi-period (dashboard):",
        e,
      );
    }
  }
  return null;
}

/** The integration's token, refreshed first when it has expired and can be. */
async function freshToken(
  supabase: DashboardDb,
  integration: { id: string; api_key?: unknown; settings?: unknown },
): Promise<string> {
  let tok = integration.api_key as string;
  const intSettings = (integration.settings || {}) as GscTokenSettings;
  if (
    intSettings.expires_at &&
    new Date(intSettings.expires_at) < new Date() &&
    intSettings.refresh_token
  ) {
    const refreshResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: Deno.env.get("GOOGLE_CLIENT_ID") || "",
        client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") || "",
        refresh_token: intSettings.refresh_token,
        grant_type: "refresh_token",
      }),
    });
    const refreshData = await refreshResponse.json();
    if (refreshData.access_token) {
      tok = refreshData.access_token;
      const newExpiresAt = new Date(
        Date.now() + refreshData.expires_in * 1000,
      ).toISOString();
      await supabase
        .from("tenant_integrations")
        .update({
          api_key: tok,
          settings: { ...intSettings, expires_at: newExpiresAt },
        })
        .eq("id", integration.id);
    }
  }
  return tok;
}
