// Characterizes src/video.tsx (the CarmenVideo promo) before it is split: 400 seeded scenes
// rendered to markup at seeded frames and sizes, with "remotion" faked, pinned by a digest.
import { createHash } from "node:crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { remotionFake, view } from "./fake-remotion-view.test-fixture.mjs";

vi.mock("remotion", () => remotionFake);
const { CarmenVideo } = await import("../src/video.tsx");

const KINDS = ["sink", "chaos", "arrival", "lift", "surface", "cta"];
const DIGEST =
  "5df4f655b17c7771c87e4f1e6d58fbe7e0d231c38af1b0c5770a96b347200ad1";

function rngOf(seed) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  function pick(list) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  }
  return pick;
}

function sceneOf(pick, i) {
  return {
    id: `scene-${i}`,
    durationFrames: pick([30, 45, 90]),
    kind: pick(KINDS),
    caption: pick(["", "קרמן", "Your site sinks"]),
    background: pick([undefined, "bg.png"]),
    website: pick([undefined, "site.png"]),
    carmen: pick([undefined, "carmen.png"]),
    voiceover: pick([undefined, "vo.mp3"]),
  };
}

test("CarmenVideo renders 400 seeded films the same", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 400; seed++) {
    const pick = rngOf(seed);
    const scenes = [0, 1].map((i) => sceneOf(pick, i));
    Object.assign(view, {
      frame: pick([0, 1, 7, 15, 29, 44, 60, 89]),
      width: pick([1080, 1920, 720]),
      height: pick([1920, 1080, 1280]),
    });
    const props = { title: "T", scenes, music: pick([undefined, "m.mp3"]) };
    const film = renderToStaticMarkup(React.createElement(CarmenVideo, props));
    hash.update(`${seed}:${film}\n`);
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
