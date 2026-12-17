import { assertEquals } from "jsr:@std/assert@1";
import { handleStreamableMcpRequest } from "./mcp-streamable-http.ts";

Deno.test(
  "GET SSE keepalive stops enqueueing after stream cancel",
  async () => {
    const res = await handleStreamableMcpRequest(
      new Request("https://example/functions/v1/carmen-mcp/mcp", {
        method: "GET",
        headers: { accept: "text/event-stream" },
      }),
      async () => new Response("{}"),
    );
    assertEquals(res.status, 200);
    assertEquals(res.headers.get("content-type"), "text/event-stream");
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();

    await new Promise((r) => setTimeout(r, 30));
  },
);
