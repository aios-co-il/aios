import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { aspectRatioCss, filmAspect, totalSeconds } from "./filmFrame";
import { changedText, sceneDraft, spokenLine } from "./sceneTextEdit";
import type { StoryboardScene } from "./storyboardScenes";

/** Pins the scene-text and film-frame helpers over a seeded grid, so moving them changes nothing. */

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const WORDS = ["", " ", "שלום", " שלום ", "hello", "  x", "y  ", "דיבור"];
const FORMATS = [
  undefined,
  "",
  "9:16",
  " 16:9 ",
  "1:1",
  "4.5:5",
  "abc",
  "9:",
  ":16",
  "1.:2",
  42,
];

function pick<T>(random: () => number, list: Array<T>): T {
  return list[Math.floor(random() * list.length)];
}

function scene(random: () => number, index: number): StoryboardScene {
  return {
    id: `s${index}`,
    number: index + 1,
    title: pick(random, WORDS),
    overlayText: pick(random, WORDS),
    voiceover: pick(random, WORDS),
    dialogue: pick(random, WORDS),
    lipsync: random() < 0.5,
    speaker: pick(random, WORDS),
    motionPrompt: pick(random, WORDS),
    durationS: Math.round(random() * 1000) / 100,
    state: "picture",
    stillUrl: null,
    clipUrl: null,
  };
}

function run(seed: number) {
  const random = rng(seed);
  const scenes = Array.from({ length: 1 + Math.floor(random() * 5) }, (_, i) =>
    scene(random, i),
  );
  const draft = {
    overlay_text: pick(random, WORDS),
    voiceover_text: pick(random, WORDS),
    dialogue: pick(random, WORDS),
  };
  const format = pick(random, FORMATS);
  const payload =
    random() < 0.1 ? null : ({ format } as Record<string, unknown>);
  const aspect = filmAspect(payload);
  return {
    spoken: scenes.map(spokenLine),
    drafts: scenes.map(sceneDraft),
    changed: scenes.map((one) => changedText(one, draft)),
    aspect,
    css: [aspectRatioCss(aspect), aspectRatioCss(String(format ?? ""))],
    total: totalSeconds(scenes),
  };
}

test("scene text and film frame helpers keep their answers over 600 seeds", () => {
  const results = Array.from({ length: 600 }, (_, seed) => run(seed));
  const digest = createHash("sha256")
    .update(JSON.stringify(results))
    .digest("hex");
  expect(digest).toBe(
    "fe7217f2f5b8558c16665359afd0391ea9663c85c3b7f6a4d4932f1da08d1c42",
  );
});
