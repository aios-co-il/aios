import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { handleSpotifyAuth, type SpotifyAuthPorts } from "./handler.ts";
import { signState } from "../_shared/spotify/user-auth.ts";
import { executorClient } from "../run-ai-agent/executors/executor-client.test-fixture.ts";

const ENV: Record<string, string> = {
  SPOTIFY_CLIENT_ID: "id",
  SPOTIFY_CLIENT_SECRET: "secret",
};
const OWNER = { userId: "u1", tenantId: "t1", nonce: "n1" };

/** A database whose row for the user holds this nonce; spent is how many rows the spend matches. */
function ports(storedNonce: string | null, spent = 1) {
  const { context, calls } = executorClient((request) => {
    if (request.method === "GET") {
      return {
        id: "row1",
        settings: storedNonce ? { state_nonce: storedNonce } : {},
      };
    }
    return new URL(request.url).search.includes("state_nonce")
      ? Array.from({ length: spent }, () => ({ id: "row1" }))
      : {};
  });
  const spotify: Array<string> = [];
  const fake: SpotifyAuthPorts = {
    env: (name) => ENV[name],
    fetch: (_input, init) => {
      spotify.push(String(init?.body));
      return Promise.resolve(
        Response.json({
          access_token: "a",
          refresh_token: "r1234",
          scope: "s",
        }),
      );
    },
    db: () => context.supabase,
  };
  return { fake, calls, spotify };
}

async function callback(fake: SpotifyAuthPorts, secret = "secret") {
  const state = await signState(secret, OWNER);
  return handleSpotifyAuth(
    new Request(
      `https://x/functions/v1/spotify-auth?code=c&state=${encodeURIComponent(state)}`,
    ),
    fake,
  );
}

Deno.test(
  "a valid callback spends the nonce, then stores the sign-in for the user and org in the state",
  async () => {
    const { fake, calls } = ports("n1");
    const response = await callback(fake);
    assertEquals(response.status, 200);
    const [spend, save] = calls.filter((c) => c.method === "PATCH");
    assertMatch(decodeURIComponent(spend.url), /settings->>state_nonce=eq\.n1/);
    assertMatch(spend.url, /tenant_id=eq\.t1/);
    assertEquals((spend.body as { settings: unknown }).settings, {});
    assertEquals((save.body as { api_key: string }).api_key, "r1234");
    assertMatch(save.url, /tenant_id=eq\.t1/);
    const read = calls.find((c) => c.method === "GET");
    assertMatch(read?.url ?? "", /user_id=eq\.u1/);
  },
);

Deno.test(
  "a used, replaced or raced link is refused before Spotify is called",
  async () => {
    for (const [stored, spent] of [
      [null, 1],
      ["n2", 1],
      ["n1", 0],
    ] as const) {
      const { fake, calls, spotify } = ports(stored, spent);
      const response = await callback(fake);
      assertEquals(response.status, 400);
      assertMatch(await response.text(), /כבר נוצל/);
      assertEquals(spotify.length, 0);
      assertEquals(
        calls.some((c) => (c.body as { api_key?: string })?.api_key),
        false,
      );
    }
  },
);

Deno.test(
  "a forged state writes nothing and does not call Spotify",
  async () => {
    const { fake, calls, spotify } = ports("n1");
    const response = await callback(fake, "other");
    assertEquals(response.status, 400);
    assertMatch(await response.text(), /לא תקף/);
    assertEquals([calls.length, spotify.length], [0, 0]);
  },
);
