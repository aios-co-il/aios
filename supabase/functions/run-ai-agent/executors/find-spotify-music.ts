import {
  appToken,
  MAX_RESULTS,
  spotifyGet,
  spotifyKeysFromEnv,
} from "../../_shared/spotify/catalog.ts";
import { readMusic, readMusicType } from "../../_shared/spotify/music.ts";
import type { SpotifyPorts } from "./spotify-player.ts";

type FindSpotifyMusicArgs = { query?: string; type?: string; limit?: number };

const NOT_CONNECTED =
  "ספוטיפיי עוד לא מחובר: חסרים המפתחות SPOTIFY_CLIENT_ID ו-SPOTIFY_CLIENT_SECRET של אפליקציית AIOS בספוטיפיי.";

const defaultPorts: SpotifyPorts = {
  env: (name) => Deno.env.get(name),
  fetch: (input, init) => fetch(input, init),
};

/**
 * Finds songs, artists, albums or playlists by name in Spotify's public catalog and returns their
 * links. Reads only Spotify; nothing is played or sent and no org data is touched.
 */
export async function executeFindSpotifyMusic(
  args: FindSpotifyMusicArgs,
  _context: unknown,
  ports: SpotifyPorts = defaultPorts,
) {
  const query = String(args.query ?? "").trim();
  if (!query) {
    return { error: "צריך query: שם השיר, האמן, האלבום או הפלייליסט" };
  }
  const keys = spotifyKeysFromEnv(ports.env);
  if (!keys) {
    return { error: NOT_CONNECTED };
  }

  const type = readMusicType(args.type);
  const limit = Math.min(
    Math.max(Math.trunc(Number(args.limit) || 5), 1),
    MAX_RESULTS,
  );
  const params = new URLSearchParams({
    q: query,
    type,
    market: "IL",
    limit: String(limit),
  });
  try {
    const token = await appToken(keys, ports.fetch);
    const body = await spotifyGet(`/search?${params}`, token, ports.fetch);
    const results = readMusic(body, type);
    return results.length > 0
      ? { results }
      : { results, message: "לא נמצאה מוזיקה מתאימה בספוטיפיי" };
  } catch (error) {
    console.error("[find_spotify_music] Spotify call failed", error);
    return { error: `החיפוש בספוטיפיי נכשל: ${(error as Error).message}` };
  }
}
