import {
  type AdsDb,
  type AdsIntegration,
  type AdsSettings,
  googleConfig,
} from "../context.ts";

/** Google's answer to a refresh_token grant. */
export type RefreshAnswer = {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

/** Asks Google for a new access token for this refresh token. */
export async function requestNewAccessToken(
  refreshToken: string,
): Promise<RefreshAnswer> {
  const { clientId, clientSecret } = googleConfig();
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  return await tokenResponse.json();
}

/** Whether Google refused the refresh token for good, so the user must connect again. */
export function isPermanentRefusal(error: string): boolean {
  return (
    error === "invalid_grant" ||
    error === "unauthorized_client" ||
    error === "invalid_client"
  );
}

/** Turns the connection off and records why, so the UI asks for a new connect. */
export async function markNeedsReauth(
  serviceClient: AdsDb,
  integration: AdsIntegration,
  tokens: RefreshAnswer,
): Promise<void> {
  await serviceClient
    .from("tenant_integrations")
    .update({
      is_active: false,
      settings: {
        ...integration.settings,
        needs_reauth: true,
        last_auth_error: `${tokens.error}${tokens.error_description ? ": " + tokens.error_description : ""}`,
        last_auth_error_at: new Date().toISOString(),
      },
    })
    .eq("id", integration.id);
}

/** The connection's settings with the new expiry and the earlier auth error cleared. */
export function refreshedSettings(
  integration: AdsIntegration,
  tokens: RefreshAnswer,
): AdsSettings {
  const expiresAt = new Date(
    Date.now() + (tokens.expires_in ?? Number.NaN) * 1000,
  ).toISOString();
  const settings: AdsSettings = {
    ...integration.settings,
    expires_at: expiresAt,
  };
  delete settings.needs_reauth;
  delete settings.last_auth_error;
  delete settings.last_auth_error_at;
  return settings;
}

/** Saves the new access token and settings and turns the connection back on. */
export async function saveNewAccessToken(
  serviceClient: AdsDb,
  integration: AdsIntegration,
  accessToken: string | undefined,
  settings: AdsSettings,
): Promise<void> {
  await serviceClient
    .from("tenant_integrations")
    .update({ api_key: accessToken, is_active: true, settings })
    .eq("id", integration.id);
}
