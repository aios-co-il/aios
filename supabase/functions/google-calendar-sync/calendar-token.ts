/** The user's Google Calendar token: its row and its refresh. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** A calendar_tokens row, as the sync reads it. */
export type CalendarToken = {
  user_id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  next_sync_token: string | null;
};

/** A usable access token, or that the user must connect Google again. */
type AccessToken = { accessToken: string; needsReconnect: boolean };

/** Marks the token as revoked so the user is asked to reconnect. */
async function markNeedsReconnect(
  serviceClient: SupabaseClient,
  userId: string,
): Promise<void> {
  await serviceClient
    .from("calendar_tokens")
    .update({
      needs_reconnect: true,
      sync_status: "needs_reconnect",
      sync_error: "refresh token revoked",
    })
    .eq("user_id", userId);
}

/**
 * The token's access token, refreshed with Google and saved when it expires
 * within a minute. A revoked refresh token marks the row; other failures throw.
 */
export async function refreshAccessTokenIfNeeded(
  serviceClient: SupabaseClient,
  token: CalendarToken,
): Promise<AccessToken> {
  const expiresAt = new Date(token.expires_at);
  if (expiresAt > new Date(Date.now() + 60_000)) {
    return { accessToken: token.access_token, needsReconnect: false };
  }
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    throw new Error("Missing Google OAuth credentials");
  }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: token.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const data = await r.json();
  if (!data.access_token) {
    if (data.error === "invalid_grant") {
      await markNeedsReconnect(serviceClient, token.user_id);
      return { accessToken: "", needsReconnect: true };
    }
    throw new Error(`Token refresh failed: ${data.error || "unknown"}`);
  }
  const newExpiresAt = new Date(Date.now() + data.expires_in * 1000);
  await serviceClient
    .from("calendar_tokens")
    .update({
      access_token: data.access_token,
      expires_at: newExpiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", token.user_id);
  return { accessToken: data.access_token, needsReconnect: false };
}
