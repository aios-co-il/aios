import {
  appToken,
  MAX_RESULTS,
  type SpotifyEpisode,
  spotifyGet,
  spotifyKeysFromEnv,
  toEpisode,
} from "../../_shared/spotify/catalog.ts";

type FindSpotifyEpisodeArgs = { query?: string; show?: string; limit?: number };

/** What the executor needs from outside; tests pass fakes. */
export type FindSpotifyEpisodePorts = {
  env(name: string): string | undefined;
  fetch: typeof fetch;
};

const MARKET = "IL";
const NOT_CONNECTED =
  "ספוטיפיי עוד לא מחובר: חסרים המפתחות SPOTIFY_CLIENT_ID ו-SPOTIFY_CLIENT_SECRET של אפליקציית AIOS בספוטיפיי.";

const defaultPorts: FindSpotifyEpisodePorts = {
  env: (name) => Deno.env.get(name),
  fetch: (input, init) => fetch(input, init),
};

/**
 * Finds podcast episodes in Spotify's public catalog and returns their links, newest of a show
 * first when a show is named. Reads only Spotify; nothing is sent and no org data is touched.
 */
export async function executeFindSpotifyEpisode(
  args: FindSpotifyEpisodeArgs,
  _context: unknown,
  ports: FindSpotifyEpisodePorts = defaultPorts,
) {
  const query = String(args.query ?? "").trim();
  const show = String(args.show ?? "").trim();
  if (!query && !show) {
    return { error: "צריך query (מה מחפשים) או show (שם הפודקאסט)" };
  }

  const keys = spotifyKeysFromEnv(ports.env);
  if (!keys) {
    return { error: NOT_CONNECTED };
  }

  const limit = Math.min(
    Math.max(Math.trunc(Number(args.limit) || 5), 1),
    MAX_RESULTS,
  );
  try {
    const token = await appToken(keys, ports.fetch);
    function get(path: string) {
      return spotifyGet(path, token, ports.fetch);
    }
    const episodes = show
      ? await showEpisodes(get, show, query, limit)
      : await searchEpisodes(get, query, limit);
    return episodes.length > 0
      ? { episodes }
      : { episodes, message: "לא נמצא פרק מתאים בספוטיפיי" };
  } catch (error) {
    console.error("[find_spotify_episode] Spotify call failed", error);
    return { error: `החיפוש בספוטיפיי נכשל: ${(error as Error).message}` };
  }
}

type Get = (path: string) => Promise<Record<string, unknown>>;

async function searchEpisodes(get: Get, query: string, limit: number) {
  const params = new URLSearchParams({
    q: query,
    type: "episode",
    market: MARKET,
    limit: String(limit),
  });
  const body = await get(`/search?${params}`);
  const episodes = readItems(
    (body.episodes as Record<string, unknown>)?.items,
    null,
  );
  return await Promise.all(episodes.map((episode) => withShow(get, episode)));
}

/**
 * Search results leave out the show, so each one is read once more for its show's name. A read
 * that fails keeps the episode without it.
 */
async function withShow(get: Get, episode: SpotifyEpisode) {
  const id = episode.uri.split(":")[2];
  if (episode.show || !id) {
    return episode;
  }
  try {
    const full = await get(
      `/episodes/${encodeURIComponent(id)}?market=${MARKET}`,
    );
    const name = ((full.show ?? {}) as Record<string, unknown>).name;
    return typeof name === "string" ? { ...episode, show: name } : episode;
  } catch {
    return episode;
  }
}

/**
 * The show's latest episodes; with a query, those whose name or full description has it. Only
 * that show's episodes are returned, so a show Spotify cannot find gives none.
 */
async function showEpisodes(
  get: Get,
  show: string,
  query: string,
  limit: number,
) {
  const params = new URLSearchParams({
    q: show,
    type: "show",
    market: MARKET,
    limit: "1",
  });
  const found = await get(`/search?${params}`);
  const items = (found.shows as Record<string, unknown>)?.items;
  const first = (Array.isArray(items) ? items[0] : null) as Record<
    string,
    unknown
  > | null;
  if (!first || typeof first.id !== "string") {
    return [];
  }

  const page = await get(
    `/shows/${encodeURIComponent(first.id)}/episodes?market=${MARKET}&limit=${MAX_RESULTS}`,
  );
  const needle = query.toLowerCase();
  const raw = Array.isArray(page.items) ? page.items : [];
  const matching = raw.filter((item) => {
    const episode = (item ?? {}) as Record<string, unknown>;
    return `${String(episode.name ?? "")} ${String(episode.description ?? "")}`
      .toLowerCase()
      .includes(needle);
  });
  return readItems(
    matching,
    typeof first.name === "string" ? first.name : null,
  ).slice(0, limit);
}

function readItems(items: unknown, show: string | null): Array<SpotifyEpisode> {
  if (!Array.isArray(items)) {
    return [];
  }
  return items
    .map((item) => toEpisode(item, show))
    .filter((e): e is SpotifyEpisode => e !== null);
}
