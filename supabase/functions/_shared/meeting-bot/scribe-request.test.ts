import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";

import { diarizeMeetingAudioWithTimeout } from "./scribe-request.ts";

describe("diarizeMeetingAudioWithTimeout", () => {
  const realFetch = globalThis.fetch;
  let aborted = false;

  beforeEach(() => {
    aborted = false;
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    Deno.env.set("ELEVENLABS_SCRIBE_TIMEOUT_MS", "80");
    globalThis.fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborted = true;
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    Deno.env.delete("ELEVENLABS_API_KEY");
    Deno.env.delete("ELEVENLABS_SCRIBE_TIMEOUT_MS");
  });

  it("aborts the ElevenLabs fetch when the timeout elapses", async () => {
    const result = await diarizeMeetingAudioWithTimeout(new Blob(["audio"]));
    assertEquals(result, null);
    assertEquals(aborted, true);
  });
});
