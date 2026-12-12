// Characterization of the film's edit decisions: sound effect cues, transitions, scene lengths,
// speaking spans and the music envelope. The digest pins 600 seeded runs, so moving this code
// cannot change it.
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { WHOOSH_LEAD, effectCues } from "../src/compose/effect-cues.ts";
import {
  fitScenes,
  musicEnvelope,
  sceneTransition,
  speaks,
  speechSpans,
  transitionFrames,
} from "../src/compose/workshop-edit.ts";
import type { Span } from "../src/compose/types.ts";

const DIGEST =
  "3019b448fd03134c99318cb90a55e6b0298a35bd309711b9b16bf53d331d37ea";
const TYPES = [
  "cut",
  "crossfade",
  "slide",
  "whip",
  "glitch",
  "ripple",
  "zoom",
  "nope",
  7,
];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function spansOf(pick: ReturnType<typeof rng>): Array<Span> {
  return Array.from({ length: pick([0, 1, 2, 3, 5]) }, () => {
    const start = pick([-10, 0, 3, 9, 20, 40, 70, 120, 200]);
    return [start, start + pick([-5, 0, 1, 6, 15, 30, 60])] as Span;
  });
}

function runSeed(seed: number) {
  const pick = rng(seed);
  const fps = pick([24, 25, 30]);
  const totalFrames = pick([10, 60, 150, 300]);
  let at = 0;
  const scenes = Array.from({ length: pick([0, 1, 2, 3, 5]) }, () => {
    const scene = {
      startFrame: at,
      transitionFrames: pick([undefined, null, 0, 6, 15]),
    };
    at += pick([0, 10, 40, 90]);
    return scene;
  });
  const cues = effectCues(scenes, {
    fps,
    totalFrames,
    ...(pick([true, false]) ? { whoosh: pick([null, "whoosh.mp3", ""]) } : {}),
    ...(pick([true, false]) ? { impact: pick([null, "impact.mp3"]) } : {}),
    ...(pick([true, false]) ? { whooshFrames: pick([0, 12, 40]) } : {}),
    ...(pick([true, false]) ? { impactFrames: pick([0, 30, 90]) } : {}),
    ...(pick([true, false])
      ? { endCardStart: pick([null, 0, 50, 120.5, 280, 400]) }
      : {}),
    ...(pick([true, false])
      ? {
          cutSounds: pick([
            null,
            [],
            Array.from({ length: pick([1, 2, 4]) }, () =>
              pick([
                undefined,
                { file: "air.mp3", frames: pick([0, -5, 8, 30]) },
              ]),
            ),
          ]),
        }
      : {}),
  });
  const counts = Array.from({ length: pick([0, 1, 2, 4]) }, () =>
    pick([0, 1, 7, 30, 61]),
  );
  const spans = spansOf(pick);
  return {
    cues,
    transitions: [0, 1, 2, 3, 4, 5].map((index) =>
      sceneTransition(index, pick([undefined, ...TYPES])),
    ),
    frames: transitionFrames(
      pick([0, 2, 9, 30, 90]),
      pick([0, 3, 12, 45, 90]),
      String(pick(TYPES)),
    ),
    fit: fitScenes(counts, pick([0, 10, 59.5, 100, 240, Number.NaN])),
    spans: speechSpans(spans, pick([undefined, 0, 5, 18, 40])),
    envelope: musicEnvelope(
      spans,
      totalFrames,
      pick([
        undefined,
        {},
        { base: 0.3, ducked: 0.1 },
        { attack: 0, release: 0 },
        { attack: 20, release: 30, hold: 10 },
      ]),
    ),
    speaks: speaks(spans, pick([0, 10, 50]), pick([5, 40, 300])),
    lead: WHOOSH_LEAD,
  };
}

test("edit decisions stay the same over 600 seeded runs", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 600; seed++) {
    hash.update(JSON.stringify(runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
