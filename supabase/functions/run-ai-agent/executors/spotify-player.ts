import type { ToolExecutionContext } from "../tool-context.ts";
import { spotifyKeysFromEnv } from "../../_shared/spotify/catalog.ts";
import { tokenRequest } from "../../_shared/spotify/token.ts";
import {
  authorizeUrl,
  signState,
  spotifyRedirectUri,
} from "../../_shared/spotify/user-auth.ts";
import {
  loadSpotifyRefreshToken,
  saveSpotifyConnection,
  saveSpotifyStateNonce,
} from "../../_shared/spotify/connection.ts";
import { toSpotifyUri } from "../../_shared/spotify/player.ts";
import { ringUserId as certainUserId } from "./phone-ring-user.ts";
import { runPlayerAction } from "./spotify-player-action.ts";

type PlayerArgs = { action?: string; link?: string; device?: string };
type Context = Pick<
  ToolExecutionContext,
  "tenantId" | "actorUserId" | "supabase" | "callerPhone" | "surface"
>;

/** What the executors need from outside; tests pass fakes. */
export type SpotifyPorts = {
  env(name: string): string | undefined;
  fetch: typeof fetch;
  /** How long to wait before reading an empty device list again. */
  deviceWaitMs?: number;
};

const NOT_CONNECTED =
  "ספוטיפיי עוד לא מחובר: חסרים המפתחות SPOTIFY_CLIENT_ID ו-SPOTIFY_CLIENT_SECRET של אפליקציית AIOS בספוטיפיי.";
const NO_USER =
  "החיבור לספוטיפיי אישי, ולא זוהה המשתמש שמבקש. צריך משתמש מחובר ב-AIOS, ובוואטסאפ שמספר הטלפון שלו יהיה רשום בכרטיס העובד.";

const ALREADY_CONNECTED =
  "הספוטיפיי של המשתמש כבר מחובר, אז אין צורך בקישור. לנגן או לעצור: spotify_player. קישור חדש רק עם reconnect=true.";

const defaultPorts: SpotifyPorts = {
  env: (name) => Deno.env.get(name),
  fetch: (input, init) => fetch(input, init),
};

/**
 * A one-time sign-in link for the caller's own Spotify, valid for 15 minutes. Sends nothing.
 * A connected user gets no link unless reconnect is true, so a play request never asks for one.
 */
export async function executeConnectSpotify(
  args: { reconnect?: boolean },
  context: Context,
  ports: SpotifyPorts = defaultPorts,
) {
  const keys = spotifyKeysFromEnv(ports.env);
  if (!keys) {
    return { error: NOT_CONNECTED };
  }
  const { supabase, tenantId } = context;
  const userId = await certainUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const connected = await loadSpotifyRefreshToken(supabase, tenantId, userId);
  if (connected && args.reconnect !== true) {
    return { already_connected: true, message: ALREADY_CONNECTED };
  }
  const owner = { userId, tenantId };
  const nonce = crypto.randomUUID();
  await saveSpotifyStateNonce(supabase, owner, nonce);
  const state = await signState(keys.clientSecret, { ...owner, nonce });
  return {
    link: authorizeUrl(keys, spotifyRedirectUri(ports.env), state),
    message:
      "קישור אישי וחד-פעמי להתחברות לספוטיפיי, בתוקף 15 דקות. רק הקישור האחרון עובד. אחרי ההתחברות אפשר לנגן במכשירים של המשתמש (צריך Premium).",
  };
}

/** Plays a Spotify link on one of the caller's devices, pauses, or lists the devices. */
export async function executeSpotifyPlayer(
  args: PlayerArgs,
  context: Context,
  ports: SpotifyPorts = defaultPorts,
) {
  const keys = spotifyKeysFromEnv(ports.env);
  if (!keys) {
    return { error: NOT_CONNECTED };
  }
  const action = String(args.action ?? "play");
  const uri = action === "play" ? toSpotifyUri(String(args.link ?? "")) : null;
  if (action === "play" && !uri) {
    return {
      error:
        "צריך link בספוטיפיי: שיר, אמן, אלבום או פלייליסט מ-find_spotify_music, או פרק מ-find_spotify_episode",
    };
  }
  try {
    const userId = await certainUserId(context);
    if (!userId) {
      return { error: NO_USER };
    }
    const owner = { tenantId: context.tenantId, userId };
    const refresh = await loadSpotifyRefreshToken(
      context.supabase,
      owner.tenantId,
      owner.userId,
    );
    if (!refresh) {
      return {
        error:
          "המשתמש עוד לא חיבר את הספוטיפיי שלו. connect_spotify נותן קישור להתחברות.",
      };
    }
    const token = await tokenRequest(
      keys,
      { grant_type: "refresh_token", refresh_token: refresh },
      ports.fetch,
    );
    if (token.refreshToken && token.refreshToken !== refresh) {
      await saveSpotifyConnection(
        context.supabase,
        owner,
        token.refreshToken,
        token.scope,
      );
    }
    return await runPlayerAction(
      action,
      token.accessToken,
      uri,
      String(args.device ?? ""),
      ports,
    );
  } catch (error) {
    console.error("[spotify_player] failed", error);
    return { error: `ספוטיפיי לא הצליח: ${(error as Error).message}` };
  }
}
