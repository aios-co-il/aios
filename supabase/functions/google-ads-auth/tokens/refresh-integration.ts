import type { AdsDb, AdsIntegration } from "../context.ts";
import {
  isPermanentRefusal,
  markNeedsReauth,
  refreshedSettings,
  requestNewAccessToken,
  saveNewAccessToken,
} from "./google-refresh.ts";

/**
 * The connection with a fresh access token, saved; the connection unchanged
 * when it has no refresh token or Google refuses (a permanent refusal also
 * turns it off).
 */
export async function refreshIntegrationToken(
  serviceClient: AdsDb,
  integration: AdsIntegration,
): Promise<AdsIntegration> {
  const refreshToken = integration?.settings?.refresh_token;
  if (!refreshToken) {
    return integration;
  }
  const tokens = await requestNewAccessToken(refreshToken);
  if (tokens.error) {
    console.error(
      "Token refresh failed for integration",
      integration.id,
      tokens.error,
    );
    if (isPermanentRefusal(tokens.error)) {
      await markNeedsReauth(serviceClient, integration, tokens);
    }
    return integration;
  }
  const settings = refreshedSettings(integration, tokens);
  await saveNewAccessToken(
    serviceClient,
    integration,
    tokens.access_token,
    settings,
  );
  return { ...integration, api_key: tokens.access_token, settings };
}
