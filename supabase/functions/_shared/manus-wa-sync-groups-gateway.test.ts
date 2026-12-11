import { assertEquals } from "jsr:@std/assert@1";
import { fetchGroupsFromGateway } from "./manus-wa-sync-groups-core.mjs";

const OWN_GATEWAY = "https://wa-gateway.example.com";

/** Runs `run` with fetch answering one group, and returns the URLs and auth headers it got. */
async function withFakeGateway(run: () => Promise<unknown>) {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((input: string | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          groups: [{ id: "120363000000000001@g.us", name: "אוטומציות" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = realFetch;
  }
  return calls;
}

Deno.test("fetchGroupsFromGateway", async (t) => {
  Deno.env.set("WA_GATEWAY_ALLOWED_HOSTS", new URL(OWN_GATEWAY).hostname);

  await t.step("lists a gateway line's groups on its own gateway", async () => {
    const calls = await withFakeGateway(() =>
      fetchGroupsFromGateway("inst-1", "line-key", {
        gateway_url: OWN_GATEWAY,
      }),
    );
    assertEquals(calls.length, 1);
    assertEquals(calls[0].url, `${OWN_GATEWAY}/api/v1/instances/inst-1/groups`);
    assertEquals(calls[0].headers["X-Api-Key"], "line-key");
  });

  await t.step("keeps a Manus line on the Manus gateway", async () => {
    const calls = await withFakeGateway(() =>
      fetchGroupsFromGateway("inst-2", "manus-key", {}),
    );
    assertEquals(
      calls[0].url.endsWith("/api/v1/instances/inst-2/groups"),
      true,
    );
    assertEquals(calls[0].url.startsWith(OWN_GATEWAY), false);
  });
});
