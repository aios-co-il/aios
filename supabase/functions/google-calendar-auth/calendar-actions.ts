// The signed-in user's calendar actions: disconnect, start a connect (init)
// and connection status. calendar_tokens is server-only, so every query uses
// the service role and filters by this user.
import { allowedAppOrigin } from "../_shared/google-oauth/app-origin.ts";
import { callbackUri } from "../_shared/google-oauth/exchange-code.ts";
import {
  oauthStateSecret,
  signOAuthState,
} from "../_shared/google-oauth/oauth-state.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { buildCalendarAuthorizeUrl } from "./authorize-url.ts";

/** Deletes the user's calendar token; a failed delete throws. */
export async function disconnectCalendar(
  tokensClient: DbClient,
  userId: string,
): Promise<{ success: true }> {
  const { error: deleteError } = await tokensClient
    .from("calendar_tokens")
    .delete()
    .eq("user_id", userId);

  if (deleteError) {
    console.error("Delete error:", deleteError);
    throw deleteError;
  }
  return { success: true };
}

/** The Google consent URL for this user, signed with the app origin. */
export async function calendarAuthUrl(
  tokensClient: DbClient,
  userId: string,
  origin: string | null,
): Promise<{ authUrl: string }> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  if (!clientId) {
    console.error("GOOGLE_CLIENT_ID is missing!");
    throw new Error("Missing GOOGLE_CLIENT_ID secret");
  }

  // Consent (and so a new refresh_token) is skipped only when the stored one
  // can be reused: a reconnect without consent gets no refresh_token, and
  // complete reuses the stored one only for the same, known Google account.
  // A token marked needs_reconnect stopped working, so it is never reused.
  const { data: existingToken, error: existingTokenError } = await tokensClient
    .from("calendar_tokens")
    .select("refresh_token, google_email, needs_reconnect")
    .eq("user_id", userId)
    .maybeSingle();
  if (existingTokenError) {
    throw new Error(
      `calendar_tokens lookup failed: ${existingTokenError.message}`,
    );
  }
  const canReuseRefresh =
    !!existingToken?.refresh_token &&
    !!existingToken.google_email &&
    !existingToken.needs_reconnect;

  const authUrl = buildCalendarAuthorizeUrl({
    clientId,
    redirectUri: callbackUri("google-calendar-auth", "callback"),
    state: await signOAuthState(
      {
        userId,
        tenantId: null,
        origin: allowedAppOrigin(origin),
        addNew: false,
      },
      oauthStateSecret(),
    ),
    forceConsent: !canReuseRefresh,
  });
  return { authUrl };
}

/** Whether the user has a calendar token, and its Google account. */
export async function calendarStatus(
  tokensClient: DbClient,
  userId: string,
): Promise<{ connected: boolean; google_email: string | null }> {
  const { data: tokenData, error: statusError } = await tokensClient
    .from("calendar_tokens")
    .select("google_email")
    .eq("user_id", userId)
    .maybeSingle();
  if (statusError) {
    throw new Error(`calendar_tokens status failed: ${statusError.message}`);
  }
  return {
    connected: !!tokenData,
    google_email: tokenData?.google_email || null,
  };
}
