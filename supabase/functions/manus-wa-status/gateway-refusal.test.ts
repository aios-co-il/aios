import { assertEquals } from "jsr:@std/assert@1";
import { loadInstanceStatus } from "./status-gateway.ts";

const CORS = { "Access-Control-Allow-Origin": "*" };

Deno.test(
  "a refused gateway_url answers 400 line_gateway_refused without fetching",
  async () => {
    let fetches = 0;
    const realFetch = globalThis.fetch;
    globalThis.fetch = (() => {
      fetches++;
      return Promise.resolve(new Response("{}"));
    }) as typeof fetch;
    try {
      const status = await loadInstanceStatus({
        settings: { gateway_url: "https://evil.example.com" },
        corsHeaders: CORS,
        integrationId: "line-1",
        instanceId: "inst-1",
        apiKey: "key",
      });
      if (!("reply" in status)) {
        throw new Error("expected a refusal reply");
      }
      assertEquals(status.reply.status, 400);
      assertEquals(await status.reply.json(), {
        error: "line_gateway_refused",
        reason: "host_not_allowed",
        host: "evil.example.com",
        integrationId: "line-1",
      });
      assertEquals(fetches, 0);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test("a gateway error keeps its status", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(new Response("down", { status: 502 }))) as typeof fetch;
  try {
    const status = await loadInstanceStatus({
      settings: {},
      corsHeaders: CORS,
      instanceId: "inst-1",
      apiKey: "key",
    });
    if (!("reply" in status)) {
      throw new Error("expected a gateway error reply");
    }
    assertEquals(status.reply.status, 502);
    assertEquals(await status.reply.json(), {
      error: "Gateway error",
      status: 502,
      details: { raw: "down" },
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});
