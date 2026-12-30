/** Songs, artists, albums and playlists of Spotify's catalog, as the tools hand them on. */

type Json = Record<string, unknown>;

export const MUSIC_TYPES = ["track", "artist", "album", "playlist"] as const;
export type MusicType = (typeof MUSIC_TYPES)[number];

export type SpotifyMusic = {
  type: MusicType;
  name: string;
  /** The artists of a track or album, or the owner of a playlist. */
  by: string | null;
  album: string | null;
  url: string;
};

/** The kind of music a tool call names; anything else is read as a track. */
export function readMusicType(value: unknown): MusicType {
  return MUSIC_TYPES.find((type) => type === value) ?? "track";
}

/** The items of one type on a search page, without the empty slots Spotify can send. */
export function readMusic(body: Json, type: MusicType): Array<SpotifyMusic> {
  const items = ((body[`${type}s`] ?? {}) as Json).items;
  return (Array.isArray(items) ? items : [])
    .map((raw) => toMusic(raw, type))
    .filter((item): item is SpotifyMusic => item !== null);
}

function toMusic(raw: unknown, type: MusicType): SpotifyMusic | null {
  const item = (raw ?? {}) as Json;
  const urls = (item.external_urls ?? {}) as Json;
  if (typeof item.name !== "string" || typeof urls.spotify !== "string") {
    return null;
  }
  const artists = Array.isArray(item.artists) ? item.artists : [];
  const owner = ((item.owner ?? {}) as Json).display_name;
  const names = artists.map((artist) => String((artist as Json)?.name ?? ""));
  const album = ((item.album ?? {}) as Json).name;
  return {
    type,
    name: item.name,
    by:
      names.filter(Boolean).join(", ") ||
      (typeof owner === "string" ? owner : null),
    album: typeof album === "string" ? album : null,
    url: urls.spotify,
  };
}
