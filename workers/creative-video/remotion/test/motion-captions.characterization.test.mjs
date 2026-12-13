// Characterizes src/workshop-motion-captions.tsx before it is split: 400 seeded caption tracks
// rendered to markup at seeded frames, sizes and accents, with "remotion" faked, pinned by a
// digest.
import { createHash } from "node:crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { remotionFake, view } from "./fake-remotion-view.test-fixture.mjs";

vi.mock("remotion", () => remotionFake);
const { MotionCaptions } = await import("../src/workshop-motion-captions.tsx");

const FRAMES = Array.from({ length: 100 }, (_, i) => i);
const DIGEST =
  "10d86be5d99b030bdd3b55fffb20301d6eaa0bdefb1d93c0e85e48f3838799a9";

function rngOf(seed) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  function pick(list) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  }
  return pick;
}

function captionsOf(pick) {
  const captions = [];
  let at = pick([0, 2, 5]);
  for (let c = 0; c < pick([1, 2, 3]); c++) {
    const words = [];
    for (let w = 0; w < pick([1, 2, 3, 4]); w++) {
      const length = pick([3, 6, 10]);
      words.push({
        text: pick(["היא", "קוראת", "AIOS", "2026", "את הנתונים", "w"]),
        startFrame: at,
        endFrame: at + length,
        line: pick([undefined, 0, 1]),
        key: pick([undefined, true, false]),
        ltr: pick([undefined, true, false]),
      });
      at += length + pick([0, 1, 4]);
    }
    // A phrase may hold its last word a while after it is said.
    at += pick([0, 2, 6, 10]);
    captions.push({ startFrame: words[0].startFrame, endFrame: at, words });
    at += pick([0, 3, 12]);
  }
  return captions;
}

test("MotionCaptions renders 400 seeded caption tracks the same", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 400; seed++) {
    const pick = rngOf(seed);
    const captions = captionsOf(pick);
    Object.assign(view, {
      frame: pick(FRAMES),
      width: pick([1080, 1920, 720]),
      height: pick([1920, 1080, 1280]),
    });
    const props = {
      captions,
      accent: pick(["#08F467", "#ff3366", "#ffffff", "#123456"]),
      fontFamily: pick(["Heebo", "Rubik"]),
    };
    const markup = renderToStaticMarkup(
      React.createElement(MotionCaptions, props),
    );
    hash.update(`${seed}:${markup}\n`);
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
