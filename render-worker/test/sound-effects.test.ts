import { expect, test } from "vitest";
import {
  NOT_IN_PRODUCTION,
  SOUND_EFFECTS,
  filmSoundEffects,
  soundEffectsCostUsd,
} from "../src/jobs/sound-effects.ts";
import { effectsByKind } from "../src/jobs/sound-effects-stored.ts";
import {
  SOUND_EFFECTS_VERSION,
  TRANSITION_NAMES,
} from "../src/jobs/sound-effects-catalog.ts";
import {
  generateSoundEffect,
  soundEffectBody,
} from "../src/providers/elevenlabsSound.ts";
import { fakeFetch, headerOf, jsonBodyOf } from "./fakes.ts";
import type { FetchCall } from "./fakes.ts";
import {
  ALL,
  QUOTE,
  asset,
  effectNamed,
  effectsDb,
  item,
  run,
} from "./sound-effects.test-fixture.ts";

test("a sound effect is asked of ElevenLabs as the public API documents it", async () => {
  expect(soundEffectBody({ text: "whoosh", durationS: 40 })).toStrictEqual({
    text: "whoosh",
    duration_seconds: 30,
    prompt_influence: 0.5,
    model_id: "eleven_text_to_sound_v2",
  });
  const seen: Array<FetchCall> = [];
  const bytes = await generateSoundEffect({
    apiKey: "xi-test",
    text: "low hit",
    durationS: 2.5,
    promptInfluence: 0.6,
    fetchImpl: fakeFetch(async (url, init) => {
      seen.push({ url, init });
      return new Response(new Uint8Array([0xff, 0xfb, 1, 2]), { status: 200 });
    }),
  });
  expect(bytes.length).toBe(4);
  expect(seen[0].url).toBe(
    "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128",
  );
  expect(seen[0].init.method).toBe("POST");
  expect(headerOf(seen[0].init, "xi-api-key")).toBe("xi-test");
  expect(jsonBodyOf(seen[0].init)).toStrictEqual({
    text: "low hit",
    duration_seconds: 2.5,
    prompt_influence: 0.6,
    model_id: "eleven_text_to_sound_v2",
  });
  await expect(
    generateSoundEffect({
      apiKey: "xi-test",
      text: "x",
      durationS: 1,
      fetchImpl: async () =>
        new Response('{"detail":{"status":"invalid_api_key"}}', {
          status: 401,
        }),
    }),
  ).rejects.toThrow(/sound effect 401/);
});

test("the film's set is made once, each sound stored, recorded on the run and priced", async () => {
  const db = effectsDb();
  const asked: Array<Parameters<typeof generateSoundEffect>[0]> = [];
  const current = run();
  const result = await filmSoundEffects({
    db,
    run: current,
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate: async (input) => {
      asked.push(input);
      return new Uint8Array([1, 2, 3]);
    },
    log: () => {},
  });
  // Six transition sounds and the impact, each asked once with its own prompt and length.
  expect(asked.map((input) => input.text)).toStrictEqual(
    ALL.map((name) => SOUND_EFFECTS[name].text),
  );
  expect(asked.map((input) => input.durationS)).toStrictEqual([
    1, 1, 0.7, 1, 1.2, 0.6, 2,
  ]);
  expect(asked.every((input) => input.apiKey === "xi-key")).toBe(true);
  expect(Object.keys(result.paths)).toStrictEqual(ALL);
  expect(result.paths.air).toBe(`${item.folder}/sound-effects/air-run-1.mp3`);
  expect(result.error).toBe(null);
  // 7.5 s at 40 credits a second: what the quote prices.
  expect(result.costUsd).toBe(soundEffectsCostUsd(ALL));
  expect(result.costUsd).toBeCloseTo(7.5 * 40 * 0.0003, 4);
  expect(db.calls.uploads.length).toBe(7);
  expect(new Set(db.calls.uploads.map((u) => u.bucket))).toStrictEqual(
    new Set(["creative-video"]),
  );
  // Each stored path and its price are on the run before the next sound is paid for.
  expect(db.calls.updates[0].patch.output?.sound_effects).toStrictEqual({
    air: result.paths.air,
  });
  expect(
    db.calls.updates[0].patch.output?.sound_effects_cost_usd,
  ).toStrictEqual({ air: soundEffectsCostUsd(["air"]) });
  expect(current.output?.sound_effects).toStrictEqual(result.paths);
  expect(
    Object.keys(current.output?.sound_effects_cost_usd ?? {}),
  ).toStrictEqual(ALL);
  // Each sound is the film's asset, named after it, so later renders find it.
  expect(db.calls.inserts.map((i) => i.row.type)).toStrictEqual(
    Array(7).fill("sound_effect"),
  );
  expect(db.calls.inserts.map((i) => i.row.meta.effect)).toStrictEqual(ALL);
  expect(db.calls.inserts[2].row.meta).toMatchObject({
    effect: "blip",
    kind: "transition",
    version: SOUND_EFFECTS_VERSION,
    provider: "elevenlabs",
    duration_s: 0.7,
    cost_usd: soundEffectsCostUsd(["blip"]),
  });
  expect(db.calls.inserts[6].row.meta).toMatchObject({
    effect: "impact",
    kind: "impact",
  });
  expect(effectsByKind(result.paths)).toStrictEqual({
    transitions: TRANSITION_NAMES.map((name) => ({
      name,
      path: result.paths[name],
    })),
    impact: result.paths.impact,
  });
});

test("a later render reuses each stored sound and makes only the missing ones, once", async () => {
  let paid: Array<string> = [];
  async function generate({ text }: { text: string }) {
    paid.push(effectNamed(text));
    return new Uint8Array([1]);
  }
  const reused = await filmSoundEffects({
    db: effectsDb({
      assets: [...ALL.map((name) => asset(name)), asset("impact", 0)],
    }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
  });
  expect(reused).toStrictEqual({
    paths: Object.fromEntries(ALL.map((name) => [name, `t/${name}-v2.mp3`])),
    costUsd: 0,
    error: null,
  });
  expect(paid).toStrictEqual([]);
  // A film with part of the set: the next production pays only for the rest.
  const part = await filmSoundEffects({
    db: effectsDb({
      assets: [asset("air"), asset("chime"), asset("impact")],
    }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
    log: () => {},
  });
  expect(paid).toStrictEqual(["shimmer", "blip", "swish", "swipe"]);
  expect(part.paths.air).toBe("t/air-v2.mp3");
  expect(part.paths.blip).toBe(`${item.folder}/sound-effects/blip-run-1.mp3`);
  expect(part.costUsd).toBe(
    soundEffectsCostUsd(["shimmer", "blip", "swish", "swipe"]),
  );
  paid = [];
  // A retry of the run reuses what its first attempt stored.
  const retried = await filmSoundEffects({
    db: effectsDb({ assets: [asset("air")] }),
    run: run({
      sound_effects: Object.fromEntries(
        ALL.slice(1).map((name) => [name, `t/attempt-1-${name}.mp3`]),
      ),
    }),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
  });
  expect(retried.paths.air).toBe("t/air-v2.mp3");
  expect(retried.paths.swipe).toBe("t/attempt-1-swipe.mp3");
  expect(retried.error).toBe(null);
  // A charged effect that could not be stored is not made again on the retry.
  const stopped = await filmSoundEffects({
    db: effectsDb(),
    run: run({ sound_effects_error: "stored failed" }),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
  });
  expect(stopped.error).toBe("stored failed");
  expect(paid).toStrictEqual([]);
});

test("a film made before the set keeps its one whoosh and impact until a production makes the set", async () => {
  const assets = [asset("whoosh", 1), asset("impact", 1)];
  let paid = 0;
  async function generate() {
    paid += 1;
    return new Uint8Array([1]);
  }
  const free = await filmSoundEffects({
    db: effectsDb({ assets }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    generate,
  });
  expect(free.paths).toStrictEqual({
    whoosh: "t/whoosh-v1.mp3",
    impact: "t/impact-v1.mp3",
  });
  expect(free.error).toBe(NOT_IN_PRODUCTION);
  expect(effectsByKind(free.paths)).toStrictEqual({
    transitions: [{ name: "whoosh", path: "t/whoosh-v1.mp3" }],
    impact: "t/impact-v1.mp3",
  });
  expect(paid).toBe(0);
  // The production makes the whole set; the old ones are then left out.
  const made = await filmSoundEffects({
    db: effectsDb({ assets }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
    log: () => {},
  });
  expect(paid).toBe(7);
  expect(Object.keys(made.paths)).toStrictEqual(ALL);
  expect(made.paths.impact).toBe(
    `${item.folder}/sound-effects/impact-run-1.mp3`,
  );
  // Part of the set stands alone: the old whoosh never plays beside the new sounds.
  const part = await filmSoundEffects({
    db: effectsDb({ assets: [...assets, asset("swish")] }),
    run: run(),
    item,
    generate,
  });
  expect(part.paths).toStrictEqual({
    swish: "t/swish-v2.mp3",
    impact: "t/impact-v1.mp3",
  });
});
