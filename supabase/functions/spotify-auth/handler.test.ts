import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { handleSpotifyAuth, type SpotifyAuthPorts } from "./handler.ts";
import { signState } from "../_shared/spotify/user-auth.ts";
import { executorClient } from "../run-ai-agent/executors/executor-client.test-fixture.ts";

const ENV: Record<string, string> = {
  SPOTIFY_CLIENT_ID: "id",
  SPOTIFY_CLIENT_SECRET: "secret",
};

function ports(token: Record<string, unknown>) {
  const { context, calls } = executorClient((request) =>
    request.method === "GET" ? null : {},
  );
  const spotify: Array<string> = [];
  const fake: SpotifyAuthPorts = {
    env: (name) => ENV[name],
    fetch: (_input, init) => {
      spotify.push(String(init?.body));
      return Promise.resolve(Response.json(token));
    },
    db: () => context.supabase,
  };
  return { fake, calls, spotify };
}

Deno.test(
  "a valid callback stores the sign-in for the user and org in the state",
  async () => {
    const { fake, calls } = ports({
      access_token: "a",
      refresh_token: "r1234",
      scope: "s",
    });
    const state = await signState("secret", { userId: "u1", tenantId: "t1" });
    const response = await handleSpotifyAuth(
      new Request(
        `https://x/functions/v1/spotify-auth?code=c&state=${encodeURIComponent(state)}`,
      ),
      fake,
    );
    assertEquals(response.status, 200);
    const insert = calls.find((c) => c.method === "POST");
    const body = insert?.body as Record<string, unknown>;
    assertEquals(
      [body.tenant_id, body.user_id, body.integration_type, body.api_key],
      ["t1", "u1", "spotify", "r1234"],
    );
  },
);

Deno.test(
  "a forged state writes nothing and does not call Spotify",
  async () => {
    const { fake, calls, spotify } = ports({});
    const state = await signState("other", { userId: "u1", tenantId: "t1" });
    const response = await handleSpotifyAuth(
      new Request(`https://x/?code=c&state=${encodeURIComponent(state)}`),
      fake,
    );
    assertEquals(response.status, 400);
    assertMatch(await response.text(), /לא תקף/);
    assertEquals([calls.length, spotify.length], [0, 0]);
  },
);
