import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { generateVoice } from "../src/jobs/sound.ts";
import { openRouterSpeechBody } from "../src/providers/openrouterTts.ts";
import { fakeFetch, headerOf, jsonBodyOf } from "./fakes.ts";
import {
  VOICE,
  audio,
  fakeDb,
  voiceRun,
} from "./openrouterTts.test-fixture.ts";

// These tests count provider calls, so the nikud step (vocalize.test.ts) is off here.
beforeEach(() => vi.stubEnv("NIKUD_DICTA_URL", "off"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("the request asks Eleven v4 for an mp3 in the chosen ElevenLabs voice", () => {
  expect(openRouterSpeechBody("שלום", VOICE)).toStrictEqual({
    model: "elevenlabs/eleven-v4",
    input: "שלום",
    voice: VOICE,
    response_format: "mp3",
  });
});

test("a rejected ElevenLabs key narrates through OpenRouter at the price it reports", async () => {
  const urls: Array<string> = [];
  vi.stubGlobal(
    "fetch",
    fakeFetch(async (url, init) => {
      urls.push(String(url));
      if (String(url).includes("api.elevenlabs.io")) {
        return new Response(
          JSON.stringify({ detail: { status: "invalid_api_key" } }),
          { status: 401 },
        );
      }
      if (String(url).endsWith("/audio/speech")) {
        expect(headerOf(init, "Authorization")).toBe("Bearer sk-or");
        expect(jsonBodyOf<{ voice: string }>(init).voice).toBe(VOICE);
        return audio({ "x-generation-id": "gen-1" });
      }
      if (String(url).includes("/generation?id=gen-1")) {
        return new Response(JSON.stringify({ data: { total_cost: 0.0017 } }));
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const run = voiceRun();
  const db = fakeDb(run);
  const result = await generateVoice({
    db,
    run,
    apiKey: "bad-eleven",
    googleKey: null,
    resolveOpenRouterKey: async () => "sk-or",
    log: () => {},
  });
  expect(result.provider).toBe("openrouter");
  expect(result.costUsd).toBe(0.0017);
  // The audio is stored and recorded on the run before the narration is attached.
  expect(db.calls.map((call) => call[0])).toStrictEqual([
    "upload",
    "update",
    "rpc",
  ]);
  expect(db.calls[0][3]).toBe("audio/mpeg");
  expect(run.output?.audio_meta?.cost_reported).toBe(true);
  // A retry of the same run reuses the stored audio and pays nothing.
  urls.length = 0;
  await generateVoice({
    db,
    run,
    apiKey: "bad-eleven",
    resolveOpenRouterKey: async () => "sk-or",
    log: () => {},
  });
  expect(urls).toStrictEqual([]);
});

test("without an ElevenLabs key OpenRouter narrates before Gemini and estimates a missing price", async () => {
  const urls: Array<string> = [];
  vi.stubGlobal(
    "fetch",
    fakeFetch(async (url) => {
      urls.push(String(url));
      if (String(url).endsWith("/audio/speech")) {
        return audio();
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const run = voiceRun();
  const result = await generateVoice({
    db: fakeDb(run),
    run,
    apiKey: null,
    googleKey: "g",
    resolveOpenRouterKey: async () => "sk-or",
    log: () => {},
  });
  expect(result.provider).toBe("openrouter");
  // "שלום לכולם תודה שבאתם" is 21 characters at $0.00008.
  expect(result.costUsd).toBe(0.0017);
  expect(run.output?.audio_meta?.cost_reported).toBe(false);
  expect(urls).toStrictEqual(["https://openrouter.ai/api/v1/audio/speech"]);
});

test("the paid narration and the save of its file run inside the worker's submit guard", async () => {
  let inside = false;
  const seen: Array<[string, boolean]> = [];
  vi.stubGlobal(
    "fetch",
    fakeFetch(async (url) => {
      seen.push(["speech", inside]);
      if (String(url).endsWith("/audio/speech")) {
        return audio();
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const run = voiceRun();
  const db = fakeDb(run);
  const upload = db.upload;
  db.upload = async (...args: Parameters<typeof upload>) => {
    seen.push(["upload", inside]);
    return upload(...args);
  };
  const update = db.update;
  db.update = async (...args: Parameters<typeof update>) => {
    seen.push(["save", inside]);
    return update(...args);
  };
  await generateVoice({
    db,
    run,
    apiKey: null,
    resolveOpenRouterKey: async () => "sk-or",
    log: () => {},
    submitting: async (submit) => {
      inside = true;
      try {
        return await submit();
      } finally {
        inside = false;
      }
    },
  });
  // A stop waits for these, so it never puts the run back to queued between payment and save.
  expect(seen).toStrictEqual([
    ["speech", true],
    ["upload", true],
    ["save", true],
  ]);
});
