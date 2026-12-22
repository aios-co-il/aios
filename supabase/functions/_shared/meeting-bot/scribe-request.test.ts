import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";

import {
  diarizeMeetingAudioWithTimeout,
  meetingBotScribeTimeoutMs,
} from "./scribe-request.ts";

describe("meetingBotScribeTimeoutMs", () => {
  afterEach(() => {
    Deno.env.delete("ELEVENLABS_SCRIBE_TIMEOUT_MS");
  });

  it("defaults to 90s when unset", () => {
    assertEquals(meetingBotScribeTimeoutMs(), 90_000);
  });

  it("clamps negative and huge values", () => {
    Deno.env.set("ELEVENLABS_SCRIBE_TIMEOUT_MS", "-1");
    assertEquals(meetingBotScribeTimeoutMs(), 90_000);
    Deno.env.set("ELEVENLABS_SCRIBE_TIMEOUT_MS", "1");
    assertEquals(meetingBotScribeTimeoutMs(), 5_000);
    Deno.env.set("ELEVENLABS_SCRIBE_TIMEOUT_MS", "99999999");
    assertEquals(meetingBotScribeTimeoutMs(), 300_000);
  });
});

describe("diarizeMeetingAudioWithTimeout", () => {
  const realFetch = globalThis.fetch;
  let aborted = false;

  beforeEach(() => {
    aborted = false;
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    Deno.env.set("ELEVENLABS_SCRIBE_TIMEOUT_MS", "5000");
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
