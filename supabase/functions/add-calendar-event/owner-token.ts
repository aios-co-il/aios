// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";

/**
 * A live Google access token of the calendar owner: the stored one, or a
 * refreshed one saved back. Throws when the calendar is not connected or the
 * refresh fails.
 */
export async function calendarOwnerAccessToken(
  serviceClient: any,
  calendarOwnerId: string,
): Promise<string> {
  const { data: tokenData, error: tokenError } = await serviceClient
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", calendarOwnerId)
    .single();

  if (tokenError || !tokenData) {
    throw new Error(
      "Calendar not connected. Please connect your Google Calendar first.",
    );
  }

  let accessToken = tokenData.access_token;
  const expiresAt = new Date(tokenData.expires_at);

  // Refresh token if expired
  if (expiresAt <= new Date()) {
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
    const newExpiresAt = new Date(
      Date.now() + (refreshData.expires_in as number) * 1000,
    );

    // Update token in database using service client
    await serviceClient
      .from("calendar_tokens")
      .update({
        access_token: accessToken,
        expires_at: newExpiresAt.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", calendarOwnerId);
  }
  return accessToken;
}
