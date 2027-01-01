import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";
import {
  executeConnectSpotify,
  executeSpotifyPlayer,
  type SpotifyPorts,
} from "./spotify-player.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const OWN = "972501234567";
const STRANGER = "972509999999";
const ENV: Record<string, string> = {
  SPOTIFY_CLIENT_ID: "id",
  SPOTIFY_CLIENT_SECRET: "secret",
  SUPABASE_URL: "https://x.supabase.co",
};

/** A WhatsApp turn that runs as USER, a member with the phone OWN and a connected Spotify. */
function whatsappTurn(callerPhone: string | null) {
  const rows: Record<string, Array<unknown>> = {
    tenant_member_phones: [{ phone: OWN }],
    tenant_integrations: [{ api_key: "refresh" }],
    tenant_users: [{ user_id: USER, role: "campaigner" }],
  };
  const { context, calls } = executorClient(
    (request: Request) => {
      const table = new URL(request.url).pathname.split("/").at(-1) ?? "";
      const found = rows[table] ?? [];
      const single = request.headers.get("accept")?.includes("vnd.pgrst");
      return single ? (found[0] ?? null) : found;
    },
    200,
    { tenantId: TENANT, actorUserId: USER, callerPhone, surface: "whatsapp" },
  );
  const spotifyCalls: Array<string> = [];
  const ports: SpotifyPorts = {
    env: (name) => ENV[name],
    fetch: async (input) => {
      spotifyCalls.push(new URL(String(input)).pathname);
      return Response.json({ access_token: "access" });
    },
  };
  function connectionReads() {
    return calls.filter((one) => one.url.includes("/tenant_integrations"))
      .length;
  }
  return { context, ports, spotifyCalls, connectionReads };
}

Deno.test(
  "a WhatsApp sender who isn't surely that member reaches no Spotify account",
  async () => {
    for (const phone of [STRANGER, null]) {
      const turn = whatsappTurn(phone);
      const linked = await executeConnectSpotify(
        { reconnect: true },
        turn.context,
        turn.ports,
      );
      const paused = await executeSpotifyPlayer(
        { action: "pause" },
        turn.context,
        turn.ports,
      );

      assertMatch((linked as { error: string }).error, /לא זוהה/);
      assertMatch((paused as { error: string }).error, /לא זוהה/);
      assertEquals([turn.connectionReads(), turn.spotifyCalls], [0, []]);
    }
  },
);

Deno.test("a member's own phone uses their own Spotify", async () => {
  const turn = whatsappTurn("050-1234567");

  const paused = await executeSpotifyPlayer(
    { action: "pause" },
    turn.context,
    turn.ports,
  );

  assertEquals(paused, { paused: true });
});
