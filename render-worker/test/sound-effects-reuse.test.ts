import { expect, test } from "vitest";
import {
  NOT_IN_PRODUCTION,
  OVER_QUOTE,
  filmSoundEffects,
  soundEffectsCostUsd,
} from "../src/jobs/sound-effects.ts";
import { defined } from "./fakes.ts";
import {
  ALL,
  QUOTE,
  asset,
  effectNamed,
  effectsDb,
  item,
  run,
} from "./sound-effects.test-fixture.ts";

test("without a working key the film has no effects and says why once", async () => {
  const noKey = await filmSoundEffects({
    db: effectsDb(),
    run: run(),
    item,
    resolveKey: async () => null,
    quotedUsd: QUOTE,
    generate: async () => {
      throw new Error("not called");
    },
  });
  expect(noKey.paths).toStrictEqual({});
  expect(noKey.error).toMatch(/אין מפתח ElevenLabs/);

  let calls = 0;
  const db = effectsDb();
  const current = run();
  const refused = await filmSoundEffects({
    db,
    run: current,
    item,
    resolveKey: async () => "xi-bad",
    quotedUsd: QUOTE,
    generate: async () => {
      calls += 1;
      throw new Error(
        'elevenlabs sound effect 401: {"status":"invalid_api_key"}',
      );
    },
    log: () => {},
  });
  // The same key refuses the rest of the set: one call, not seven.
  expect(calls).toBe(1);
  expect(refused.error).toMatch(/מפתח ה-ElevenLabs לא תקין/);
  expect(refused.costUsd).toBe(0);
  expect(current.output?.sound_effects_error).toBe(refused.error);

  const lost = await filmSoundEffects({
    db: effectsDb({ failUpload: true }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate: async () => new Uint8Array([1]),
    log: () => {},
  });
  expect(lost.error).toMatch(/לא נוצר שוב/);
  // The provider charged for the one it made.
  expect(lost.costUsd).toBe(soundEffectsCostUsd(["air"]));
});

test("a render outside a production never pays: it reuses stored effects or goes without", async () => {
  let paid = 0;
  async function generate() {
    paid += 1;
    return new Uint8Array([1]);
  }
  const free = await filmSoundEffects({
    db: effectsDb(),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    generate,
  });
  expect(free).toStrictEqual({
    paths: {},
    costUsd: 0,
    error: NOT_IN_PRODUCTION,
  });
  const stored = await filmSoundEffects({
    db: effectsDb({ assets: ALL.map((name) => asset(name)) }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    generate,
  });
  expect(stored.error).toBe(null);
  expect(stored.costUsd).toBe(0);
  expect(paid).toBe(0);
});

test("a retry of the run still reports what its first attempt paid for the effects", async () => {
  // Attempt 1 makes and stores the set; the render then fails, and the worker requeues the
  // run with the output that attempt wrote (finish() never wrote its cost_usd).
  const first = effectsDb();
  const attempt1 = run();
  const made = await filmSoundEffects({
    db: first,
    run: attempt1,
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate: async () => new Uint8Array([1, 2]),
    log: () => {},
  });
  const all = soundEffectsCostUsd(ALL);
  expect(made.costUsd).toBe(all);
  const persisted = defined(first.calls.updates.at(-1)?.patch.output, "output");
  expect(persisted.sound_effects_cost_usd).toStrictEqual(
    Object.fromEntries(ALL.map((name) => [name, soundEffectsCostUsd([name])])),
  );

  let paid = 0;
  const assets = first.calls.inserts.map(({ row }) => ({
    url: row.url,
    meta: row.meta,
  }));
  // The retry finds the effects as the film's assets and through the run's output alike.
  for (const db of [effectsDb({ assets }), effectsDb()]) {
    const retried = await filmSoundEffects({
      db,
      run: run(structuredClone(persisted)),
      item,
      resolveKey: async () => "xi-key",
      quotedUsd: QUOTE,
      generate: async () => {
        paid += 1;
        return new Uint8Array([1]);
      },
      log: () => {},
    });
    expect(retried.paths).toStrictEqual(made.paths);
    expect(retried.costUsd).toBe(all);
    expect(retried.error).toBe(null);
  }
  expect(paid).toBe(0);

  // A charged effect that could not be stored keeps its price on the retry too.
  const lostRun = run();
  await filmSoundEffects({
    db: effectsDb({ failUpload: true }),
    run: lostRun,
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate: async () => new Uint8Array([1]),
    log: () => {},
  });
  const again = await filmSoundEffects({
    db: effectsDb(),
    run: run(structuredClone(lostRun.output)),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate: async () => {
      paid += 1;
      return new Uint8Array([1]);
    },
  });
  expect(again.costUsd).toBe(soundEffectsCostUsd(["air"]));
  expect(paid).toBe(0);
});

test("a production never pays past its quote for the effects", async () => {
  const paid: Array<string> = [];
  async function generate({ text }: { text: string }) {
    paid.push(effectNamed(text));
    return new Uint8Array([1]);
  }
  // A production quoted before the set ($0.05 for one whoosh and impact) makes what it covers.
  const older = await filmSoundEffects({
    db: effectsDb({ assets: [asset("whoosh", 1), asset("impact", 1)] }),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: 0.05,
    generate,
    log: () => {},
  });
  expect(paid).toStrictEqual(["air", "shimmer", "blip", "swish"]);
  expect(older.costUsd).toBe(soundEffectsCostUsd(paid));
  expect(older.costUsd).toBeLessThanOrEqual(0.05);
  // Version 1's impact still stands in, and the run says the set is incomplete.
  expect(older.paths.impact).toBe("t/impact-v1.mp3");
  expect("whoosh" in older.paths).toBe(false);
  expect(older.error).toBe(OVER_QUOTE);
  // The quote of the set buys all of it, to the cent.
  paid.length = 0;
  const full = await filmSoundEffects({
    db: effectsDb(),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: QUOTE,
    generate,
    log: () => {},
  });
  expect(paid).toStrictEqual(ALL);
  expect(full.costUsd).toBe(QUOTE);
  expect(full.error).toBe(null);
  // A retry counts every attempt's spend against the quote: a first attempt on the old
  // worker paid $0.0444 for version 1's whoosh and impact.
  paid.length = 0;
  const retried = await filmSoundEffects({
    db: effectsDb(),
    run: run({
      sound_effects: {
        whoosh: "t/attempt-1-whoosh.mp3",
        impact: "t/attempt-1-impact.mp3",
      },
      sound_effects_cost_usd: { whoosh: 0.0144, impact: 0.03 },
    }),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: 0.05,
    generate,
    log: () => {},
  });
  // $0.0056 is left, less than the shortest sound: nothing more is made, and the run still
  // reports both of its first attempt's charges.
  expect(paid).toStrictEqual([]);
  expect(retried.costUsd).toBe(0.0444);
  expect(retried.paths.impact).toBe("t/attempt-1-impact.mp3");
  expect(retried.error).toBe(OVER_QUOTE);
  // A quote too small for any sound makes none.
  paid.length = 0;
  const tiny = await filmSoundEffects({
    db: effectsDb(),
    run: run(),
    item,
    resolveKey: async () => "xi-key",
    quotedUsd: 0.005,
    generate,
    log: () => {},
  });
  expect(paid).toStrictEqual([]);
  expect(tiny).toStrictEqual({ paths: {}, costUsd: 0, error: OVER_QUOTE });
});
