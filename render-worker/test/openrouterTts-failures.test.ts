import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { generateMusic, generateVoice } from "../src/jobs/sound.ts";
import { synthesizeOpenRouterSpeech } from "../src/providers/openrouterTts.ts";
import { runOf } from "./fakes.ts";
import { fakeFetch, jsonBodyOf } from "./fakes.ts";
import {
  ITEM,
  TENANT,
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

test("a voice OpenRouter cannot use is retried once with a premade voice", async () => {
  const voices: Array<string> = [];
  const fetchImpl = fakeFetch(async (_url, init) => {
    const voice = jsonBodyOf<{ voice: string }>(init).voice;
    voices.push(voice);
    return voice === "sarah"
      ? audio()
      : new Response(
          JSON.stringify({ error: { message: "voice not found" } }),
          {
            status: 400,
          },
        );
  });
  const speech = await synthesizeOpenRouterSpeech({
    apiKey: "k",
    voiceId: "myClonedVoice1234567",
    text: "שלום",
    fetchImpl,
  });
  expect(voices).toStrictEqual(["myClonedVoice1234567", "sarah"]);
  expect(speech.voice).toBe("sarah");
});

test("an OpenRouter refusal with no Gemini key fails before anything is stored", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(JSON.stringify({ error: { message: "no credits" } }), {
        status: 402,
      }),
  );
  const run = voiceRun();
  const db = fakeDb(run);
  await expect(
    generateVoice({
      db,
      run,
      apiKey: null,
      resolveOpenRouterKey: async () => "sk-or",
      log: () => {},
    }),
  ).rejects.toThrow("openrouter speech 402");
  expect(db.calls).toStrictEqual([]);
});

test("empty audio after OpenRouter charged is final and never reaches Gemini", async () => {
  const urls: Array<string> = [];
  vi.stubGlobal(
    "fetch",
    fakeFetch(async (url) => {
      urls.push(String(url));
      if (String(url).endsWith("/audio/speech")) {
        return new Response(new Uint8Array([]), { status: 200 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const run = voiceRun();
  const db = fakeDb(run);
  const error = await generateVoice({
    db,
    run,
    apiKey: null,
    googleKey: "g",
    resolveOpenRouterKey: async () => "sk-or",
    log: () => {},
  }).catch((caught) => caught);
  expect(error.final).toBe(true);
  expect(error.message).toContain("returned no audio");
  expect(urls).toStrictEqual(["https://openrouter.ai/api/v1/audio/speech"]);
  expect(db.calls).toStrictEqual([]);
});

test("audio that cannot be read after a 200 is final", async () => {
  /** A 200 whose body breaks off while it is read. */
  class BrokenResponse extends Response {
    arrayBuffer = (): Promise<ArrayBuffer> =>
      Promise.reject(new Error("socket hang up"));
  }
  const broken = new BrokenResponse(new Uint8Array([1]), { status: 200 });
  const error = await synthesizeOpenRouterSpeech({
    apiKey: "k",
    voiceId: null,
    text: "שלום",
    fetchImpl: async () => broken,
  }).catch((caught) => caught);
  expect(error.final).toBe(true);
  expect(error.message).toContain("socket hang up");
});

test("music without a working ElevenLabs key fails once, so the film is assembled without it", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(JSON.stringify({ detail: "invalid_api_key" }), {
        status: 401,
      }),
  );
  const run = runOf({
    id: "run2",
    tenant_id: TENANT,
    item_id: ITEM,
    input: { prompt: "upbeat", music_length_ms: 20000 },
    output: {},
  });
  const error = await generateMusic({
    db: fakeDb(run),
    run,
    apiKey: "bad-eleven",
    log: () => {},
  }).catch((caught) => caught);
  expect(error.final).toBe(true);
  expect(error.message).toContain("בלי מיטת מוזיקה");
});
