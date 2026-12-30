// spotify-auth: Spotify's OAuth callback (no caller). The signed state names the AIOS user and
// org that asked for the link in connect_spotify; only that user's own connection is written.
// Each link works once: its nonce must match the one saved for the latest link, and is spent.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { spotifyKeysFromEnv } from "../_shared/spotify/catalog.ts";
import { tokenRequest } from "../_shared/spotify/token.ts";
import { readState, spotifyRedirectUri } from "../_shared/spotify/user-auth.ts";
import {
  saveSpotifyConnection,
  spendSpotifyStateNonce,
} from "../_shared/spotify/connection.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** What the callback needs from outside; tests pass fakes. */
export type SpotifyAuthPorts = {
  env(name: string): string | undefined;
  fetch: typeof fetch;
  db(): DbClient;
};

const defaultPorts: SpotifyAuthPorts = {
  env: (name) => Deno.env.get(name),
  fetch: (input, init) => fetch(input, init),
  db: serviceClient,
};

/** A small page in Hebrew the browser shows after Spotify sends the user back. */
function page(text: string, status = 200) {
  const html = `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Spotify · AIOS</title><body style="font-family:sans-serif;padding:2rem;text-align:center"><p>${text}</p></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function handleSpotifyAuth(
  req: Request,
  ports: SpotifyAuthPorts = defaultPorts,
): Promise<Response> {
  const url = new URL(req.url);
  const keys = spotifyKeysFromEnv(ports.env);
  if (!keys) {
    console.error(
      "[spotify-auth] SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET missing",
    );
    return page("ספוטיפיי עוד לא מוגדר ב-AIOS.", 503);
  }
  const owner = await readState(
    keys.clientSecret,
    url.searchParams.get("state") ?? "",
  );
  if (!owner) {
    console.error("[spotify-auth] refused: bad or expired state");
    return page("הקישור לא תקף או פג תוקפו. בקשו קישור חדש.", 400);
  }
  const code = url.searchParams.get("code");
  if (!code) {
    console.error("[spotify-auth] no code", url.searchParams.get("error"));
    return page("ההתחברות לספוטיפיי בוטלה.", 400);
  }
  try {
    const db = ports.db();
    if (!(await spendSpotifyStateNonce(db, owner, owner.nonce))) {
      console.error("[spotify-auth] refused: link already used or replaced");
      return page("הקישור כבר נוצל או הוחלף בקישור חדש. בקשו קישור חדש.", 400);
    }
    const token = await tokenRequest(
      keys,
      {
        grant_type: "authorization_code",
        code,
        redirect_uri: spotifyRedirectUri(ports.env),
      },
      ports.fetch,
    );
    if (!token.refreshToken) {
      throw new Error("Spotify sent no refresh token");
    }
    await saveSpotifyConnection(
      db,
      { tenantId: owner.tenantId, userId: owner.userId },
      token.refreshToken,
      token.scope,
    );
    return page("ספוטיפיי חובר. אפשר לסגור את החלון ולבקש לנגן.");
  } catch (error) {
    console.error("[spotify-auth] connect failed", error);
    return page("החיבור לספוטיפיי נכשל. נסו שוב עם קישור חדש.", 502);
  }
}
