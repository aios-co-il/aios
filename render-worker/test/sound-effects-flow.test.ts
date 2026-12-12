// Characterization of how a film's sound effects are reused, paid for and stored: rows read,
// earlier attempts, the quote, key and provider failures, and every storage call. The digest
// pins 600 seeded runs, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { filmSoundEffects } from "../src/jobs/sound-effects.ts";
import { effectsByKind } from "../src/jobs/sound-effects-stored.ts";
import { SOUND_EFFECTS } from "../src/jobs/sound-effects-catalog.ts";
import type { VideoRun } from "../src/jobs/types.ts";

const DIGEST =
  "3adcef3267100b72c5868783aec9528e7edc9bbbe3fe87d35c7bf17c440d3561";
const NAMES = [
  "air",
  "shimmer",
  "blip",
  "swish",
  "chime",
  "swipe",
  "impact",
  "whoosh",
  "x",
];
const FAILURES = [
  null,
  null,
  null,
  "sound effect 401 invalid_api_key",
  "sound effect 402 paid_plan_required",
  "sound effect 500 busy",
];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function pickMap(pick: ReturnType<typeof rng>, values: ReadonlyArray<unknown>) {
  const out: Record<string, unknown> = {};
  for (const name of NAMES) {
    const value = pick([undefined, undefined, ...values]);
    if (value !== undefined) {
      out[name] = value;
    }
  }
  return out;
}

async function runSeed(seed: number) {
  const pick = rng(seed);
  const calls: Array<unknown> = [];
  const logs: Array<string> = [];
  const rows = Array.from({ length: pick([0, 1, 2, 4, 7]) }, (_, i) => ({
    url: `t/item/fx-${i}.mp3`,
    meta: pick([
      { effect: pick(NAMES), version: 2 },
      { effect: pick(NAMES), version: 1 },
      { effect: pick(["whoosh", "impact"]), version: 1 },
      { effect: pick(NAMES), version: 3 },
      null,
    ]),
  }));
  const failAt = {
    upload: pick([-1, -1, 0, 1, 3]),
    update: pick([-1, -1, 0, 2]),
    insert: pick([-1, -1, 0, 1]),
  };
  const count = { upload: 0, update: 0, insert: 0 };
  function maybeFail(kind: keyof typeof count) {
    if (count[kind]++ === failAt[kind]) {
      throw new Error(`${kind} refused`);
    }
  }
  const db = {
    async select(table: string, query: string) {
      calls.push(["select", table, query]);
      return pick([rows, rows, { not: "rows" }]);
    },
    async update(table: string, filter: string, patch: unknown) {
      calls.push(["update", table, filter, structuredClone(patch)]);
      maybeFail("update");
      return [];
    },
    async insert(table: string, row: unknown) {
      calls.push(["insert", table, structuredClone(row)]);
      maybeFail("insert");
      return [];
    },
    async upload(
      bucket: string,
      path: string,
      bytes: Uint8Array,
      type: string,
    ) {
      calls.push(["upload", bucket, path, bytes.length, type]);
      maybeFail("upload");
    },
  };
  const failures = pickMap(pick, FAILURES);
  const output = pick([
    null,
    {},
    { sound_effects: pickMap(pick, ["t/item/earlier.mp3", 7]) },
    { sound_effects_cost_usd: pickMap(pick, [0.012, "0.008", "x", 0.0333]) },
    {
      sound_effects: Object.fromEntries(
        Object.keys(SOUND_EFFECTS)
          .filter((name) => name !== pick(Object.keys(SOUND_EFFECTS)))
          .map((name) => [name, `t/item/${name}.mp3`]),
      ),
    },
    {
      sound_effects: pickMap(pick, ["t/item/earlier.mp3"]),
      sound_effects_cost_usd: pickMap(pick, [0.012, 0.024]),
      sound_effects_error: pick([null, "", "refused before"]),
    },
  ]);
  const run = {
    id: pick(["run-1", "run/2"]),
    tenant_id: pick(["t", "tenant two"]),
    kind: "film",
    item_id: pick(["item", null]),
    scene_id: null,
    stage_id: pick(["stage", null]),
    attempts: 1,
    provider: null,
    provider_job_id: null,
    input: null,
    output,
  } as unknown as VideoRun;
  const keyMode = pick(["key", "key", "none", "throws"]);
  const result = await filmSoundEffects({
    db,
    run,
    item: { folder: pick(["t/item", "other/item"]) },
    resolveKey: async () => {
      if (keyMode === "throws") {
        throw new Error("vault down");
      }
      return keyMode === "key" ? "xi-key" : null;
    },
    async generate({ apiKey, text, durationS, promptInfluence }) {
      const name =
        Object.keys(SOUND_EFFECTS).find(
          (n) => SOUND_EFFECTS[n].text === text,
        ) ?? "?";
      calls.push([
        "generate",
        apiKey,
        text.slice(0, 30),
        durationS,
        promptInfluence,
      ]);
      const failure =
        failures[name] ?? pick([null, null, null, "late failure"]);
      if (failure) {
        throw pick([new Error(String(failure)), String(failure)]);
      }
      return new Uint8Array(pick([1, 4, 9]));
    },
    quotedUsd: pick([
      0,
      -1,
      0.005,
      0.012,
      0.021,
      0.0333,
      0.045,
      0.06,
      0.1,
      5,
      Number.NaN,
    ]),
    log: (line) => logs.push(line),
  }).catch((error: unknown) => ({ threw: String(error) }));
  const paths = pickMap(pick, ["a.mp3", 3, null]);
  return {
    result,
    output: run.output,
    calls,
    logs,
    kinds: effectsByKind(pick([undefined, paths])),
  };
}

test("film sound effects stay the same over 600 seeded runs", async () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 600; seed++) {
    hash.update(JSON.stringify(await runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
