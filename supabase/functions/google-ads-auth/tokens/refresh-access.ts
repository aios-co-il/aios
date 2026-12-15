import { withGoogleToken } from "../../_shared/google-oauth/integration-tokens.ts";
import { type AdsIntegration, adminClient, jsonResponse } from "../context.ts";
import {
  isPermanentRefusal,
  markNeedsReauth,
  refreshedSettings,
  requestNewAccessToken,
  saveNewAccessToken,
} from "./google-refresh.ts";

/** Refreshes the tenant's active Google Ads token (the `refresh_token` action). */
export async function refreshAccessToken(tenantId: string): Promise<Response> {
  // Service role, so RLS does not hide the row being refreshed.
  const serviceClient = adminClient();

  const { data: storedIntegration } = await serviceClient
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .maybeSingle();
  const integration: AdsIntegration | null = await withGoogleToken(
    serviceClient,
    storedIntegration,
  );

  const refreshToken = integration?.settings?.refresh_token;
  if (!integration || !refreshToken) {
    return jsonResponse({ error: "No refresh token found" }, 400);
  }

  const tokens = await requestNewAccessToken(refreshToken);
  if (tokens.error) {
    console.error(
      "Token refresh failed:",
      tokens.error,
      tokens.error_description,
    );
    const isPermanent = isPermanentRefusal(tokens.error);
    if (isPermanent) {
      await markNeedsReauth(serviceClient, integration, tokens);
    }
    return jsonResponse(
      {
        error: tokens.error_description || tokens.error,
        needs_reauth: isPermanent,
      },
      isPermanent ? 401 : 400,
    );
  }

  await saveNewAccessToken(
    serviceClient,
    integration,
    tokens.access_token,
    refreshedSettings(integration, tokens),
  );
  return jsonResponse({ success: true });
}
