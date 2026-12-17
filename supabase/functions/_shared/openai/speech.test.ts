import { assertEquals } from "jsr:@std/assert@1";

import { aiSpeak } from "./speech.ts";

Deno.test("aiSpeak", async (t) => {
  await t.step("passes signal to fetch and returns audio bytes", async () => {
    const controller = new AbortController();
    let seenSignal: AbortSignal | null | undefined;
    const expected = new Uint8Array([79, 103, 103, 83]);

    const result = await aiSpeak("שלום", {
      key: "test-key",
      voice: "shimmer",
      format: "opus",
      signal: controller.signal,
      fetchImpl: (_input, init) => {
        seenSignal = init?.signal;
        return Promise.resolve(new Response(expected, { status: 200 }));
      },
    });

    assertEquals(seenSignal, controller.signal);
    assertEquals(result, expected);
  });

  await t.step("returns null when the signal aborts the request", async () => {
    const controller = new AbortController();
    let aborted = false;

    const promise = aiSpeak("שלום", {
      key: "test-key",
      signal: controller.signal,
      fetchImpl: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });

    controller.abort();
    const result = await promise;

    assertEquals(aborted, true);
    assertEquals(result, null);
  });

  await t.step("returns null without calling fetch on empty text", async () => {
    let called = false;

    const result = await aiSpeak("   ", {
      key: "test-key",
      fetchImpl: () => {
        called = true;
        return Promise.resolve(new Response(null, { status: 200 }));
      },
    });

    assertEquals(called, false);
    assertEquals(result, null);
  });
});
