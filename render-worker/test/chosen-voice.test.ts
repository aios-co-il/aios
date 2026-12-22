import { expect, test } from "vitest";
import { generateClip } from "../src/jobs/clip.ts";
import { generateLipsync } from "../src/jobs/lipsync.ts";
import { speaksInChosenVoice } from "../src/narration.ts";
import { lipsyncProviderOf, runOf } from "./fakes.ts";
import type { MediaInput } from "../src/providers/types.ts";
import {
  LINE,
  MP3,
  PNG,
  RUN,
  fakeDb,
  ownPicture,
} from "./chosen-voice.test-fixture.ts";

test("only a talking scene marked for the chosen voice speaks in it", () => {
  expect(speaksInChosenVoice({ meta: ownPicture })).toBe(true);
  expect(
    speaksInChosenVoice({ meta: { ...ownPicture, chosen_voice: false } }),
  ).toBe(false);
  expect(
    speaksInChosenVoice({ meta: { chosen_voice: true, lipsync: false } }),
  ).toBe(false);
});

test("an engine that speaks leaves a chosen-voice scene silent for the lip-sync pass", async () => {
  const db = fakeDb();
  const submits: Array<MediaInput> = [];
  await generateClip({
    db,
    run: runOf({
      ...RUN,
      kind: "clip",
      input: { motion_prompt: "She turns to the camera", duration_s: 5 },
    }),
    provider: {
      name: "openrouter",
      model: "kling-v3",
      talkingModel: "veo-3.1",
      nativeSpeech: true,
      estimate: () => ({ usd: 0.42, credits: 0 }),
      submit: async (input) => {
        submits.push(input);
        return { jobId: "o-1" };
      },
      poll: async () => ({ status: "succeeded", bytes: new Uint8Array([1]) }),
    },
    log: () => {},
  });
  expect(submits[0].talking).toBe(false);
  expect(submits[0].generateAudio).toBe(false);
  expect(submits[0].prompt?.includes(LINE)).toBe(false);
  expect(submits[0].prompt?.startsWith("She turns to the camera")).toBe(true);
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  // Not marked as speaking: advance_video_production queues the voice line and its lip sync.
  expect(attach?.args.p_meta?.lipsync).toBeUndefined();
  expect(attach?.args.p_meta?.model).toBe("kling-v3");
});

test("the lip sync of a chosen-voice scene animates the user's picture with that voice's line", async () => {
  const db = fakeDb();
  const sent: Array<{ name: string; input: MediaInput }> = [];
  const result = await generateLipsync({
    db,
    run: RUN,
    keys: { elevenLabsKey: "xi" },
    providerFor: (name) =>
      lipsyncProviderOf({
        name,
        model: "creatify-aurora",
        needs: "image",
        estimate: ({ durationS }) => ({
          usd: (durationS ?? 0) * 0.1,
          credits: 0,
        }),
        submit: async (input) => {
          sent.push({ name, input });
          return { jobId: "e-1" };
        },
        poll: async () => ({ status: "succeeded", bytes: new Uint8Array([1]) }),
      }),
    env: {},
    log: () => {},
  });
  // ElevenLabs first: the still (the uploaded portrait) and the chosen voice's recording.
  expect(sent.map((entry) => entry.name)).toStrictEqual(["elevenlabs"]);
  expect(sent[0].input.imageBytes).toStrictEqual(PNG);
  expect(sent[0].input.audioBytes).toStrictEqual(MP3);
  expect(sent[0].input.aspect).toBe("9:16");
  expect(result.output.lipsync).toBe(true);
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_meta?.source_kind).toBe("still");
  expect(attach?.args.p_meta?.source_asset_id).toBe("still-1");
  expect(attach?.args.p_meta?.voice_asset_id).toBe("voice-1");
  expect(attach?.args.p_meta?.dialogue).toBe(LINE);
});

test("a chosen-voice line is tried on HeyGen, never on OpenRouter Veo, which speaks in its own voice", async () => {
  const tried: Array<string> = [];
  function providerFor(name: string) {
    tried.push(name);
    return lipsyncProviderOf({
      name,
      needs: "image",
      submit: async () => {
        throw new Error("openrouter submit 402: insufficient credits");
      },
    });
  }
  // HeyGen refuses before any job starts and nothing is left to try: Veo is not a candidate.
  await expect(
    generateLipsync({
      db: fakeDb(),
      run: RUN,
      keys: { openRouterKey: "or" },
      providerFor,
      env: {},
      log: () => {},
    }),
  ).rejects.toThrow(/openrouter submit 402/);
  expect(tried).toStrictEqual(["heygen"]);
});

/** Five 80 px stripes side by side (red, green, blue, yellow, white): a 400x300 landscape still. */
