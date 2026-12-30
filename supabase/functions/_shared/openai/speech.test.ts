import { assertEquals } from "jsr:@std/assert@1";

import { aiSpeak } from "./speech.ts";

/** An OpenAI answer whose audio is the bytes "OggS" and says `transcript`. */
function spoken(transcript: string, finish = "stop"): Response {
  const message = { audio: { data: btoa("OggS"), transcript } };
  return Response.json({ choices: [{ finish_reason: finish, message }] });
}

Deno.test("aiSpeak", async (t) => {
  await t.step("passes signal to fetch and returns audio bytes", async () => {
    const controller = new AbortController();
    let seenSignal: AbortSignal | null | undefined;
    const expected = new Uint8Array([79, 103, 103, 83]);
    let body: Record<string, unknown> = {};

    const result = await aiSpeak("שלום", {
      key: "test-key",
      voice: "shimmer",
      format: "opus",
      signal: controller.signal,
      fetchImpl: (_input, init) => {
        seenSignal = init?.signal;
        body = JSON.parse(String(init?.body));
        return Promise.resolve(spoken("שָׁלוֹם."));
      },
    });

    assertEquals(seenSignal, controller.signal);
    assertEquals(result, expected);
    assertEquals(body.model, "gpt-audio-1.5");
    assertEquals(body.audio, { voice: "shimmer", format: "opus" });
  });

  await t.step("asks once more when the model answered the text", async () => {
    const readings = ["השעה עכשיו שלוש וחצי", "מה השעה עכשיו?"];
    const result = await aiSpeak("מה השעה עכשיו?", {
      key: "test-key",
      fetchImpl: () => Promise.resolve(spoken(readings.shift() ?? "")),
    });

    assertEquals(readings, []);
    assertEquals(result, new Uint8Array([79, 103, 103, 83]));
  });

  await t.step("stays silent when both readings strayed", async () => {
    let calls = 0;
    const result = await aiSpeak("מה השעה עכשיו?", {
      key: "test-key",
      fetchImpl: () => {
        calls += 1;
        return Promise.resolve(spoken("אין לי שעון"));
      },
    });

    assertEquals(calls, 2);
    assertEquals(result, null);
  });

  await t.step("returns null when the audio was cut off", async () => {
    const result = await aiSpeak("שלום", {
      key: "test-key",
      fetchImpl: () => Promise.resolve(spoken("שלום", "length")),
    });

    assertEquals(result, null);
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
