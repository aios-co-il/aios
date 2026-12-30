/**
 * A user's own Spotify sign-in (authorization code flow), which the player needs: Spotify plays
 * only on that user's devices and only with Premium. The link carries a signed state naming the
 * AIOS user and org, so the callback stores the sign-in for exactly the user who asked for it.
 */
import { timingSafeEqualStr } from "../timing-safe-equal.ts";
import type { SpotifyKeys } from "./catalog.ts";

type Json = Record<string, unknown>;

export const PLAYER_SCOPES =
  "user-read-playback-state user-modify-playback-state";
const AUTHORIZE_URL = "https://accounts.spotify.com/authorize";
/** How long a sign-in link stays valid. */
const STATE_TTL_MS = 15 * 60_000;

export type StateOwner = { userId: string; tenantId: string };
/** The owner of a state and the one-time nonce saved on their connection when the link was made. */
export type SignedState = StateOwner & { nonce: string };

/** The callback address registered in the Spotify app; SPOTIFY_REDIRECT_URI overrides it. */
export function spotifyRedirectUri(read: (name: string) => string | undefined) {
  const explicit = read("SPOTIFY_REDIRECT_URI")?.trim();
  return explicit || `${read("SUPABASE_URL") ?? ""}/functions/v1/spotify-auth`;
}

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message),
  );
  return btoa(String.fromCharCode(...new Uint8Array(mac)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

/** A state for the sign-in link, signed with the app's secret and valid for 15 minutes. */
export async function signState(
  secret: string,
  owner: SignedState,
  now = Date.now(),
) {
  const payload = btoa(
    JSON.stringify({
      u: owner.userId,
      t: owner.tenantId,
      n: owner.nonce,
      e: now + STATE_TTL_MS,
    }),
  );
  return `${payload}.${await sign(secret, payload)}`;
}

/** The user, org and nonce a state was signed for, or null when it is forged, broken or expired. */
export async function readState(
  secret: string,
  state: string,
  now = Date.now(),
): Promise<SignedState | null> {
  const [payload, mac] = state.split(".");
  if (
    !payload ||
    !mac ||
    !timingSafeEqualStr(mac, await sign(secret, payload))
  ) {
    return null;
  }
  try {
    const body = JSON.parse(atob(payload)) as Json;
    if (
      typeof body.u !== "string" ||
      typeof body.t !== "string" ||
      typeof body.n !== "string" ||
      !body.n
    ) {
      return null;
    }
    return Number(body.e) > now
      ? { userId: body.u, tenantId: body.t, nonce: body.n }
      : null;
  } catch {
    return null;
  }
}

/** The Spotify page where the user signs in and allows AIOS to play on their devices. */
export function authorizeUrl(
  keys: SpotifyKeys,
  redirectUri: string,
  state: string,
) {
  const params = new URLSearchParams({
    client_id: keys.clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: PLAYER_SCOPES,
    state,
  });
  return `${AUTHORIZE_URL}?${params}`;
}
