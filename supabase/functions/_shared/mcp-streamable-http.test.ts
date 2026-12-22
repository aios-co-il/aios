import { assert, assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { handleStreamableMcpRequest } from "./mcp-streamable-http.ts";

const realSetTimeout = globalThis.setTimeout;

/** Waits on the real clock while FakeTime owns setTimeout, so sockets can progress. */
function realSleep(ms: number): Promise<void> {
  return new Promise((resolve) => realSetTimeout(resolve, ms));
}

Deno.test(
  "GET SSE: a client disconnect stops the keepalive without throwing",
  async () => {
    const failures: Array<unknown> = [];
    function onRejection(e: PromiseRejectionEvent) {
      failures.push(e.reason);
      e.preventDefault();
    }
    function onError(e: ErrorEvent) {
      failures.push(e.error ?? e.message);
      e.preventDefault();
    }
    globalThis.addEventListener("unhandledrejection", onRejection);
    globalThis.addEventListener("error", onError);

    const seen = Promise.withResolvers<Request>();
    const server = Deno.serve(
      { port: 0, hostname: "127.0.0.1", onListen() {} },
      (req) => {
        seen.resolve(req);
        return handleStreamableMcpRequest(req, () =>
          Promise.resolve(new Response("{}")),
        );
      },
    );
    const time = new FakeTime();
    try {
      const client = new AbortController();
      const res = await fetch(`http://127.0.0.1:${server.addr.port}/mcp`, {
        headers: { accept: "text/event-stream" },
        signal: client.signal,
      });
      assertEquals(res.headers.get("content-type"), "text/event-stream");
      assert(res.body);
      const reader = res.body.getReader();
      const first = await reader.read();
      assertEquals(new TextDecoder().decode(first.value), ": keepalive\n\n");
      const serverRequest = await seen.promise;

      client.abort();
      await reader.cancel().catch(() => undefined);
      for (let i = 0; i < 100 && !serverRequest.signal.aborted; i++) {
        await realSleep(20);
      }
      assertEquals(serverRequest.signal.aborted, true);
      await realSleep(50);

      // Past several keepalive ticks and the 120s close timer.
      await time.tickAsync(16_000);
      await time.tickAsync(16_000);
      await time.tickAsync(130_000);
      await realSleep(50);

      assertEquals(failures, []);
    } finally {
      time.restore();
      await server.shutdown();
      globalThis.removeEventListener("unhandledrejection", onRejection);
      globalThis.removeEventListener("error", onError);
    }
  },
);
