/** Spotify's token endpoint, used with the AIOS app's keys by every Spotify flow. */
import type { SpotifyKeys } from "./catalog.ts";

type Json = Record<string, unknown>;

const TOKEN_URL = "https://accounts.spotify.com/api/token";
/** A stalled Spotify call fails after this long instead of holding the agent's turn. */
export const TIMEOUT_MS = 10_000;

/** Posts to Spotify's token endpoint with the app's keys; throws with Spotify's error. */
export async function tokenRequest(
  keys: SpotifyKeys,
  form: Record<string, string>,
  fetcher: typeof fetch,
) {
  const response = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${keys.clientId}:${keys.clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => ({}))) as Json;
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error(
      `Spotify token ${response.status}: ${String(body.error ?? "")}`,
    );
  }
  return {
    accessToken: body.access_token,
    refreshToken:
      typeof body.refresh_token === "string" ? body.refresh_token : null,
    scope: typeof body.scope === "string" ? body.scope : "",
  };
}
