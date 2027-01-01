import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";
import {
  executeConnectSpotify,
  executeSpotifyPlayer,
  type SpotifyPorts,
} from "./spotify-player.ts";
import { readState } from "../../_shared/spotify/user-auth.ts";

const ENV: Record<string, string> = {
  SPOTIFY_CLIENT_ID: "id",
  SPOTIFY_CLIENT_SECRET: "secret",
  SUPABASE_URL: "https://x.supabase.co",
};
const EPISODE = "https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk";

/** Spotify with these devices; records each call as "METHOD path body". */
function spotify(
  devices: Array<unknown>,
  newRefresh?: string,
  playerAnswer = () => new Response(null, { status: 204 }),
) {
  const calls: Array<string> = [];
  const ports: SpotifyPorts = {
    deviceWaitMs: 0,
    env: (name) => ENV[name],
    fetch: async (input, init) => {
      const url = new URL(String(input));
      calls.push(
        `${init?.method ?? "GET"} ${url.pathname}${url.search} ${init?.body ?? ""}`,
      );
      if (url.host === "accounts.spotify.com") {
        return Response.json({
          access_token: "access",
          refresh_token: newRefresh,
        });
      }
      if (url.pathname.endsWith("/devices")) {
        return Response.json({ devices });
      }
      return playerAnswer();
    },
  };
  return { ports, calls };
}

/** A database holding this user's stored sign-in (or none). */
function db(refresh: string | null) {
  return executorClient(
    (request) =>
      request.method === "GET" ? (refresh ? { api_key: refresh } : null) : {},
    200,
    { actorUserId: "u1", userId: "u1" },
  );
}

Deno.test(
  "the sign-in link is signed for the caller's own user and org, with the nonce it saved",
  async () => {
    const { context, calls } = db(null);
    const result = (await executeConnectSpotify(
      {},
      context,
      spotify([]).ports,
    )) as { link: string };
    const link = new URL(result.link);
    assertEquals(
      link.searchParams.get("redirect_uri"),
      "https://x.supabase.co/functions/v1/spotify-auth",
    );
    const state = await readState(
      "secret",
      link.searchParams.get("state") ?? "",
    );
    assertEquals([state?.userId, state?.tenantId], ["u1", "t1"]);
    const insert = calls.find((c) => c.method === "POST")?.body as {
      tenant_id: string;
      user_id: string;
      is_active: boolean;
      settings: { state_nonce: string };
    };
    assertEquals(
      [insert.tenant_id, insert.user_id, insert.is_active],
      ["t1", "u1", false],
    );
    assertEquals(insert.settings.state_nonce, state?.nonce);
  },
);

Deno.test(
  "a connected user gets no sign-in link unless they ask to reconnect",
  async () => {
    const { context, calls } = db("refresh");
    const { ports } = spotify([]);
    const first = await executeConnectSpotify({}, context, ports);
    assertEquals((first as { link?: string }).link, undefined);
    assertMatch((first as { message: string }).message, /spotify_player/);
    assertEquals(
      calls.map((c) => c.method),
      ["GET"],
    );
    assertMatch(
      calls[0].url,
      /tenant_id=eq\.t1&user_id=eq\.u1&integration_type=eq\.spotify/,
    );
    const again = await executeConnectSpotify(
      { reconnect: true },
      context,
      ports,
    );
    assertMatch(
      (again as { link: string }).link,
      /^https:\/\/accounts\.spotify/,
    );
  },
);

Deno.test("without a signed-in user nothing is linked or played", async () => {
  const { context } = executorClient([]);
  const { ports, calls } = spotify([]);
  assertMatch(
    String(
      ((await executeConnectSpotify({}, context, ports)) as { error: string })
        .error,
    ),
    /משתמש/,
  );
  const played = await executeSpotifyPlayer(
    { action: "play", link: EPISODE },
    context,
    ports,
  );
  assertMatch(String((played as { error: string }).error), /משתמש/);
  assertEquals(calls, []);
});

Deno.test(
  "play reads only the caller's row and plays the episode on the active device",
  async () => {
    const { context, calls: dbCalls } = db("refresh");
    const { ports, calls } = spotify([
      { id: "d1", name: "iPhone", type: "Smartphone", is_active: true },
    ]);
    const result = await executeSpotifyPlayer(
      { action: "play", link: EPISODE },
      context,
      ports,
    );
    assertEquals(result, {
      playing: "spotify:episode:4rOoJ6Egrf8K2IrywzwOMk",
      device: "iPhone",
    });
    assertMatch(
      dbCalls[0].url,
      /tenant_id=eq\.t1&user_id=eq\.u1&integration_type=eq\.spotify/,
    );
    assertEquals(
      calls.at(-1),
      'PUT /v1/me/player/play?device_id=d1 {"uris":["spotify:episode:4rOoJ6Egrf8K2IrywzwOMk"]}',
    );
  },
);

Deno.test("it plays on a phone where nothing is playing yet", async () => {
  const { ports, calls } = spotify([
    { id: "d2", name: "Galaxy", type: "Smartphone", is_active: false },
    { id: "d1", name: "Mac", type: "Computer", is_active: false },
  ]);
  const args = { action: "play", link: EPISODE };
  await executeSpotifyPlayer(args, db("refresh").context, ports);
  assertMatch(String(calls.at(-1)), /play\?device_id=d2/);
});

Deno.test(
  "a user who never signed in is told to connect, and Spotify is not called",
  async () => {
    const { context } = db(null);
    const { ports, calls } = spotify([]);
    const result = await executeSpotifyPlayer(
      { action: "pause" },
      context,
      ports,
    );
    assertMatch(String((result as { error: string }).error), /connect_spotify/);
    assertEquals(calls, []);
  },
);

Deno.test(
  "with no open device it plays nothing and lists the devices",
  async () => {
    const { context } = db("refresh");
    const { ports, calls } = spotify([]);
    const result = await executeSpotifyPlayer(
      { action: "play", link: EPISODE },
      context,
      ports,
    );
    assertMatch(String((result as { error: string }).error), /מכשיר/);
    // The list is read twice: an app that was just opened takes a moment to show up.
    assertEquals(calls.filter((c) => c.includes("/devices")).length, 2);
    assertEquals((result as { open_link: string }).open_link, EPISODE);
    assertEquals(
      calls.some((c) => c.startsWith("PUT")),
      false,
    );
  },
);

Deno.test(
  "a rotated refresh token is saved for the same user and org",
  async () => {
    const { context, calls: dbCalls } = db("refresh");
    await executeSpotifyPlayer(
      { action: "devices" },
      context,
      spotify([], "rotated").ports,
    );
    const write = dbCalls.find((c) => c.method === "PATCH");
    assertEquals((write?.body as { api_key: string }).api_key, "rotated");
    assertMatch(String(write?.url), /tenant_id=eq\.t1/);
  },
);

Deno.test(
  "pause succeeds when Spotify answers with a plain-text id",
  async () => {
    const { context } = db("refresh");
    const { ports, calls } = spotify(
      [],
      undefined,
      () => new Response("IVqfoXIRBg", { status: 200 }),
    );
    const result = await executeSpotifyPlayer(
      { action: "pause" },
      context,
      ports,
    );
    assertEquals(result, { paused: true });
    assertEquals(calls.at(-1), "PUT /v1/me/player/pause ");
  },
);

Deno.test("a refusal that is not JSON still reports its status", async () => {
  const { context } = db("refresh");
  const { ports } = spotify(
    [],
    undefined,
    () => new Response("Bad gateway", { status: 502 }),
  );
  const result = await executeSpotifyPlayer(
    { action: "pause" },
    context,
    ports,
  );
  assertMatch(String((result as { error: string }).error), /Spotify 502/);
});
