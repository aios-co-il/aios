// The one call to Google's token endpoint that trades a refresh token for a
// new access token. Callers keep their own policy: when to refresh, where the
// new token is saved, and what a refusal means for the connection.

import type { GoogleClient } from "./google-client.ts";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Google's answer to a refresh; a failed or non-JSON answer has no access_token. */
export type GoogleRefreshAnswer = {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

export type GoogleRefreshResult = {
  ok: boolean;
  status: number;
  data: GoogleRefreshAnswer;
};

type RefreshOptions = { fetchFn?: typeof fetch; signal?: AbortSignal };

/**
 * Posts the refresh token to Google. Network errors throw; an HTTP error or a
 * body that is not JSON comes back with ok false or an empty answer.
 */
export async function refreshGoogleAccessToken(
  client: GoogleClient,
  refreshToken: string,
  { fetchFn = fetch, signal }: RefreshOptions = {},
): Promise<GoogleRefreshResult> {
  const response = await fetchFn(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal,
  });
  const data: GoogleRefreshAnswer = await response.json().catch(() => ({}));

  return { ok: response.ok, status: response.status, data };
}
