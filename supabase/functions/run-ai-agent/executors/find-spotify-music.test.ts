import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { executeFindSpotifyMusic } from "./find-spotify-music.ts";
import { toSpotifyUri } from "../../_shared/spotify/player.ts";
import type { SpotifyPorts } from "./spotify-player.ts";

/** Spotify that answers every search with this body and records the searches. */
function spotify(body: unknown, status = 200) {
  const searches: Array<string> = [];
  const ports: SpotifyPorts = {
    env: () => "key",
    fetch: (input) => {
      const url = new URL(String(input));
      if (url.host === "accounts.spotify.com") {
        return Promise.resolve(Response.json({ access_token: "token" }));
      }
      searches.push(url.search);
      return Promise.resolve(Response.json(body, { status }));
    },
  };
  return { ports, searches };
}

/** The public link of an item of this type. */
function link(type: string) {
  return { spotify: `https://open.spotify.com/${type}/4rOoJ6Egrf8K2IrywzwOMk` };
}

Deno.test("a song asked for by name comes back as a track", async () => {
  const { ports, searches } = spotify({
    tracks: {
      items: [
        null,
        {
          name: "הנה אני בא",
          artists: [{ name: "הדג נחש" }],
          album: { name: "אלבום" },
          external_urls: link("track"),
        },
      ],
    },
  });
  const result = await executeFindSpotifyMusic(
    { query: "הנה אני בא הדג נחש" },
    {},
    ports,
  );
  assertEquals(result, {
    results: [
      {
        type: "track",
        name: "הנה אני בא",
        by: "הדג נחש",
        album: "אלבום",
        url: link("track").spotify,
      },
    ],
  });
  const params = new URLSearchParams(searches[0]);
  assertEquals(
    [params.get("type"), params.get("market"), params.get("q")],
    ["track", "IL", "הנה אני בא הדג נחש"],
  );
});

Deno.test("an artist and a playlist can be found, and played", async () => {
  const artist = await executeFindSpotifyMusic(
    { query: "Bob Marley", type: "artist", limit: 50 },
    {},
    spotify({
      artists: {
        items: [{ name: "Bob Marley", external_urls: link("artist") }],
      },
    }).ports,
  );
  const [found] = (artist as { results: Array<{ url: string }> }).results;
  assertEquals(
    toSpotifyUri(found.url),
    "spotify:artist:4rOoJ6Egrf8K2IrywzwOMk",
  );
  const { ports, searches } = spotify({
    playlists: {
      items: [
        {
          name: "Reggae",
          owner: { display_name: "Spotify" },
          external_urls: link("playlist"),
        },
      ],
    },
  });
  const playlist = await executeFindSpotifyMusic(
    { query: "reggae", type: "playlist", limit: 50 },
    {},
    ports,
  );
  assertEquals(
    (playlist as { results: Array<{ by: string }> }).results[0].by,
    "Spotify",
  );
  assertEquals(new URLSearchParams(searches[0]).get("limit"), "10");
});

Deno.test("nothing found and a refusal are told apart", async () => {
  const none = await executeFindSpotifyMusic(
    { query: "x" },
    {},
    spotify({ tracks: { items: [] } }).ports,
  );
  assertMatch((none as { message: string }).message, /לא נמצאה/);
  const refused = await executeFindSpotifyMusic(
    { query: "x" },
    {},
    spotify({ error: { message: "slow down" } }, 429).ports,
  );
  assertMatch((refused as { error: string }).error, /429/);
});
