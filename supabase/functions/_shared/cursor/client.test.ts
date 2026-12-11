import { assertEquals } from "jsr:@std/assert@1";
import { cursorFetch, parseAgentResponse, parseCursorError } from "./client.ts";

Deno.test(
  "parseAgentResponse reads the agent from a create or run answer",
  () => {
    assertEquals(parseAgentResponse('{"agent":{"id":"bc-1"}}'), {
      id: "bc-1",
      url: "https://cursor.com/agents/bc-1",
    });
    assertEquals(
      parseAgentResponse(
        '{"id":"bc-2","url":"https://cursor.com/agents/bc-2"}',
      ),
      { id: "bc-2", url: "https://cursor.com/agents/bc-2" },
    );
    assertEquals(parseAgentResponse("not json"), { id: "", url: "" });
  },
);

Deno.test("parseCursorError prefers the nested message", () => {
  assertEquals(
    parseCursorError('{"error":{"message":"no credits"}}'),
    "no credits",
  );
  assertEquals(parseCursorError('{"message":"bad"}'), "bad");
  assertEquals(parseCursorError("plain"), "plain");
});

Deno.test("cursorFetch retries once with Basic auth after 401", async () => {
  const seen: Array<string> = [];
  const original = globalThis.fetch;
  globalThis.fetch = ((_url: string, init: RequestInit) => {
    const auth = (init.headers as Record<string, string>).Authorization;
    seen.push(auth.split(" ")[0]);
    return Promise.resolve(
      new Response(null, { status: seen.length === 1 ? 401 : 200 }),
    );
  }) as typeof fetch;
  try {
    const resp = await cursorFetch("key", "https://api.cursor.com/v1/models", {
      method: "GET",
    });
    assertEquals(resp.status, 200);
    assertEquals(seen, ["Bearer", "Basic"]);
  } finally {
    globalThis.fetch = original;
  }
});
