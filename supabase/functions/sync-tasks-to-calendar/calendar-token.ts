/** The caller's Google Calendar access token, refreshed and saved when it has expired. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";

/** calendar_tokens is server-only: the service client reads and saves only this user's row. */
export async function userAccessToken(
  tokensClient: DbClient,
  userId: string,
): Promise<string> {
  const { data: tokenData, error: tokenError } = await tokensClient
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (tokenError || !tokenData) {
    throw new Error(
      "Calendar not connected. Please connect your Google Calendar first.",
    );
  }

  let accessToken = tokenData.access_token;
  const expiresAt = new Date(tokenData.expires_at);
  // An unreadable expiry (NaN) never compares as expired, so it is used as is.
  const expired = expiresAt <= new Date();
  if (!expired) {
    return accessToken;
  }

  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    throw new Error("Missing Google OAuth credentials");
  }

  const refreshResponse = await refreshGoogleAccessToken(
    { clientId, clientSecret },
    tokenData.refresh_token,
  );
  const refreshData = refreshResponse.data;
  if (!refreshData.access_token) {
    throw new Error("Failed to refresh access token");
  }

  accessToken = refreshData.access_token;
  const newExpiresAt = new Date(Date.now() + refreshData.expires_in * 1000);
  const { error: saveError } = await tokensClient
    .from("calendar_tokens")
    .update({
      access_token: accessToken,
      expires_at: newExpiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (saveError) {
    // The fresh token still serves this request; the next one refreshes again.
    console.error(
      "Failed to save refreshed calendar token:",
      saveError.message,
    );
  }
  return accessToken;
}
