/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import { refreshGoogleAccessToken } from "../google-oauth/refresh-access-token.ts";

// deno-lint-ignore no-explicit-any
export async function refreshCalendarToken(
  admin: any,
  token: any,
): Promise<string | null> {
  const expiresAt = new Date(token.expires_at).getTime();
  if (Number.isFinite(expiresAt) && expiresAt > Date.now() + 60_000) {
    return token.access_token;
  }

  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret || !token.refresh_token) {
    return null;
  }

  const response = await refreshGoogleAccessToken(
    { clientId, clientSecret },
    token.refresh_token,
  );
  const data = response.data;
  if (!data.access_token) {
    if (data.error === "invalid_grant") {
      await admin
        .from("calendar_tokens")
        .update({
          needs_reconnect: true,
          sync_status: "needs_reconnect",
          sync_error: "refresh token revoked",
        })
        .eq("user_id", token.user_id);
    }
    return null;
  }

  await admin
    .from("calendar_tokens")
    .update({
      access_token: data.access_token,
      expires_at: new Date(Date.now() + data.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
      needs_reconnect: false,
    })
    .eq("user_id", token.user_id);
  return data.access_token;
}
