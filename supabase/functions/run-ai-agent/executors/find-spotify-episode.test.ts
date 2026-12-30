import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import {
  executeFindSpotifyEpisode,
  type FindSpotifyEpisodePorts,
} from "./find-spotify-episode.ts";

const KEYS: Record<string, string> = {
  SPOTIFY_CLIENT_ID: "id",
  SPOTIFY_CLIENT_SECRET: "secret",
};

function episode(name: string, description = "") {
  return {
    name,
    description,
    release_date: "2026-12-20",
    duration_ms: 1_800_000,
    uri: `spotify:episode:${name}`,
    external_urls: { spotify: `https://open.spotify.com/episode/${name}` },
  };
}

/** Spotify that answers each path (a search as "/search#<type>") and records what was asked. */
function spotify(routes: Record<string, unknown>, env = KEYS) {
  const asked: Array<string> = [];
  const ports: FindSpotifyEpisodePorts = {
    env: (name) => env[name],
    fetch: (input) => {
      const url = new URL(String(input));
      asked.push(`${url.pathname}?${url.searchParams}`);
      if (url.host === "accounts.spotify.com") {
        return Promise.resolve(Response.json({ access_token: "token" }));
      }
      const match = Object.entries(routes).find(([route]) => {
        const [path, type] = route.split("#");
        return (
          url.pathname.endsWith(path) &&
          (!type || url.searchParams.get("type") === type)
        );
      });
      return Promise.resolve(
        match
          ? Response.json(match[1])
          : Response.json({ error: { message: "no" } }, { status: 404 }),
      );
    },
  };
  return { ports, asked };
}

Deno.test(
  "without the app keys it says Spotify is not connected and calls nothing",
  async () => {
    const { ports, asked } = spotify({}, {});
    const result = await executeFindSpotifyEpisode(
      { query: "שיווק" },
      {},
      ports,
    );
    assertMatch(
      String((result as { error: string }).error),
      /SPOTIFY_CLIENT_ID/,
    );
    assertEquals(asked, []);
  },
);

Deno.test(
  "a query searches episodes in Israel and returns their links with the show's name",
  async () => {
    const { ports, asked } = spotify({
      "/search#episode": { episodes: { items: [episode("a"), null] } },
      "/episodes/a": { show: { name: "פודקאסט" } },
    });
    const result = await executeFindSpotifyEpisode(
      { query: "שיווק", limit: 50 },
      {},
      ports,
    );
    assertEquals(result, {
      episodes: [
        {
          name: "a",
          show: "פודקאסט",
          release_date: "2026-12-20",
          duration_minutes: 30,
          description: "",
          url: "https://open.spotify.com/episode/a",
          uri: "spotify:episode:a",
        },
      ],
    });
    assertMatch(asked[1], /type=episode&market=IL&limit=10$/);
    assertEquals(asked[2], "/v1/episodes/a?market=IL");
  },
);

Deno.test(
  "an episode whose show cannot be read is still returned",
  async () => {
    const { ports } = spotify({
      "/search#episode": { episodes: { items: [episode("b")] } },
    });
    const result = await executeFindSpotifyEpisode({ query: "x" }, {}, ports);
    const episodes = (result as { episodes: Array<{ show: unknown }> })
      .episodes;
    assertEquals(episodes.length, 1);
    assertEquals(episodes[0].show, null);
  },
);

Deno.test(
  "a show and a topic return the show's episodes on that topic",
  async () => {
    const { ports } = spotify({
      "/search#show": {
        shows: { items: [{ id: "s1", name: "עושים היסטוריה" }] },
      },
      "/shows/s1/episodes": {
        items: [episode("old", "רומא"), episode("new", "שיווק דיגיטלי")],
      },
    });
    const result = await executeFindSpotifyEpisode(
      { show: "עושים היסטוריה", query: "שיווק" },
      {},
      ports,
    );
    const found = (
      result as { episodes: Array<{ name: string; show: string }> }
    ).episodes;
    assertEquals(
      found.map((e) => [e.name, e.show]),
      [["new", "עושים היסטוריה"]],
    );
  },
);

Deno.test(
  "a topic deep in the description matches, and no match stays within the show",
  async () => {
    const { ports, asked } = spotify({
      "/search#show": { shows: { items: [{ id: "s1", name: "הסכת" }] } },
      "/shows/s1/episodes": {
        items: [episode("deep", `${"x".repeat(250)} שיווק`)],
      },
    });
    const deep = await executeFindSpotifyEpisode(
      { show: "הסכת", query: "שיווק" },
      {},
      ports,
    );
    assertEquals(
      (deep as { episodes: Array<{ name: string }> }).episodes.map(
        (e) => e.name,
      ),
      ["deep"],
    );
    const none = await executeFindSpotifyEpisode(
      { show: "הסכת", query: "בישול" },
      {},
      ports,
    );
    assertEquals((none as { episodes: Array<unknown> }).episodes, []);
    assertEquals(
      asked.some((a) => a.includes("type=episode")),
      false,
    );
  },
);

Deno.test("a Spotify error is reported, not thrown", async () => {
  const { ports } = spotify({});
  const result = await executeFindSpotifyEpisode({ query: "x" }, {}, ports);
  assertMatch(String((result as { error: string }).error), /Spotify 404/);
});

Deno.test(
  "an unreadable Spotify answer is an error, not no results",
  async () => {
    const ports: FindSpotifyEpisodePorts = {
      env: (name) => KEYS[name],
      fetch: (input) =>
        Promise.resolve(
          new URL(String(input)).host === "accounts.spotify.com"
            ? Response.json({ access_token: "token" })
            : new Response("{broken", { status: 200 }),
        ),
    };
    const result = await executeFindSpotifyEpisode({ query: "x" }, {}, ports);
    assertMatch(String((result as { error: string }).error), /unreadable/);
  },
);
