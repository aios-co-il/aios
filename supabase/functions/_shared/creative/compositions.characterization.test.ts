// Characterization of the creative compositions: the layouts, how one is picked for a variation,
// its prompt lock and the overlap check. The digest pins 600 seeded runs, so moving this code
// cannot change it.
import { assertStrictEquals } from "jsr:@std/assert@1";
import {
  CREATIVE_COMPOSITIONS,
  type CompositionId,
} from "./compositions-catalog.ts";
import {
  AUTO_COMPOSITION_EXCLUDE,
  DEFAULT_COMPOSITION_ID,
  buildCompositionLock,
  compositionById,
  isCompositionId,
  layoutRectsOverlap,
  pickCompositionId,
  pickVariationComposition,
} from "./compositions.ts";
import { digestOf } from "../workshop/tools/recording-db.test-fixture.ts";

const DIGEST =
  "28dcca640117cde63ae7835cae5be0538edfc31576a3895d9a3e977278d3595e";
const IDS = [
  "offer",
  "flush",
  "rail",
  "slash",
  "badge",
  "flag",
  "split",
] as const;
const VALUES = [
  ...IDS,
  "",
  "nope",
  null,
  undefined,
  7,
  "toString",
  { toString: () => "rail" },
];

function picker(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function runSeed(seed: number) {
  const pick = picker(seed);
  const some = (list: ReadonlyArray<unknown>) =>
    Array.from({ length: pick([0, 1, 3, 7]) }, () => pick(list));
  const text = pick(["", "a", "variation-1", "עברית", `seed-${seed}`, "🙂x"]);
  const rect = () => ({
    x: pick([-5, 0, 10, 50]),
    y: pick([0, 10, 90]),
    width: pick([0, 5, 40, 100]),
    height: pick([0, 5, 40]),
  });
  return {
    is: isCompositionId(pick(VALUES)),
    byId: compositionById(pick(VALUES) as CompositionId).id,
    pick: pickCompositionId(
      text,
      some(IDS) as Array<CompositionId>,
      pick([
        undefined,
        {},
        { exclude: some(IDS) as Array<CompositionId> },
        { exclude: IDS },
      ]),
    ),
    variation: pickVariationComposition({
      seed: text,
      ...(pick([true, false])
        ? { used: some(VALUES) as Array<CompositionId> }
        : {}),
      lockedId: pick([undefined, null, ...IDS]),
    }),
    lock: buildCompositionLock(pick([undefined, null, ...IDS])),
    overlap: layoutRectsOverlap(rect(), rect()),
  };
}

Deno.test(
  "creative compositions stay the same over 600 seeded runs",
  async () => {
    const runs: Array<unknown> = [
      CREATIVE_COMPOSITIONS,
      AUTO_COMPOSITION_EXCLUDE,
      DEFAULT_COMPOSITION_ID,
    ];
    for (let seed = 0; seed < 600; seed++) {
      runs.push(runSeed(seed));
    }
    assertStrictEquals(await digestOf(runs), DIGEST);
  },
);
