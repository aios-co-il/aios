/**
 * Spotify's public catalog through the app's own keys (client credentials): no user signs in,
 * so only search and public details are reachable. The keys are the SPOTIFY_CLIENT_ID and
 * SPOTIFY_CLIENT_SECRET secrets of the AIOS app at developer.spotify.com.
 */

export type SpotifyKeys = { clientId: string; clientSecret: string };

/** An episode as the tools hand it on: enough to choose one and send its link. */
export type SpotifyEpisode = {
  name: string;
  show: string | null;
  release_date: string | null;
  duration_minutes: number | null;
  description: string;
  url: string;
  uri: string;
};

type Fetch = typeof fetch;
type Json = Record<string, unknown>;

const ACCOUNTS_URL = "https://accounts.spotify.com/api/token";
const API_URL = "https://api.spotify.com/v1";
/** Spotify caps search pages at 10 for apps on the Personal tier (February 2026). */
export const MAX_RESULTS = 10;
const DESCRIPTION_CHARS = 200;
/** A stalled Spotify call fails after this long instead of holding the agent's turn. */
export const TIMEOUT_MS = 10_000;

/** The app's keys from the function's secrets, or null while they are not set. */
export function spotifyKeysFromEnv(
  read: (name: string) => string | undefined,
): SpotifyKeys | null {
  const clientId = read("SPOTIFY_CLIENT_ID")?.trim();
  const clientSecret = read("SPOTIFY_CLIENT_SECRET")?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** An app token; Spotify gives one for an hour, and a search needs only one. */
export async function appToken(keys: SpotifyKeys, fetcher: Fetch) {
  const response = await fetcher(ACCOUNTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${keys.clientId}:${keys.clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => ({}))) as Json;
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error(
      `Spotify token ${response.status}: ${String(body.error ?? "")}`,
    );
  }
  return body.access_token;
}

/** GETs one API path with the token and returns its JSON, or throws with Spotify's status. */
export async function spotifyGet(
  path: string,
  token: string,
  fetcher: Fetch,
): Promise<Json> {
  const response = await fetcher(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as Json | null;
  if (!response.ok) {
    const error = (body?.error ?? {}) as Json;
    throw new Error(
      `Spotify ${response.status}: ${String(error.message ?? "")}`,
    );
  }
  if (!body) {
    throw new Error(`Spotify ${response.status}: unreadable answer`);
  }
  return body;
}

/** Reads one episode object of a search or show page; null for the empty slots Spotify sends. */
export function toEpisode(
  raw: unknown,
  show: string | null,
): SpotifyEpisode | null {
  const item = (raw ?? {}) as Json;
  const urls = (item.external_urls ?? {}) as Json;
  if (typeof item.name !== "string" || typeof urls.spotify !== "string") {
    return null;
  }
  const showName = ((item.show ?? {}) as Json).name;
  const duration =
    typeof item.duration_ms === "number" ? item.duration_ms : null;
  return {
    name: item.name,
    show: typeof showName === "string" ? showName : show,
    release_date:
      typeof item.release_date === "string" ? item.release_date : null,
    duration_minutes: duration === null ? null : Math.round(duration / 60_000),
    description: String(item.description ?? "").slice(0, DESCRIPTION_CHARS),
    url: urls.spotify,
    uri: String(item.uri ?? ""),
  };
}
