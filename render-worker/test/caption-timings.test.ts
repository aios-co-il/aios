// Characterization of karaoke caption timing: words from an alignment, frames, spread words and
// caption lines. The digest pins 600 seeded runs, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { captionChunks } from "../src/compose/caption-lines.ts";
import {
  spreadWords,
  wordsFromAlignment,
  wordsToFrames,
} from "../src/compose/captions.ts";

const DIGEST =
  "22ccf238eea184b4c7d65e6aa49dfea4dad5af27c88b659b52dc6a9428667b5e";
const CHARS = [
  "ש",
  "ל",
  "ו",
  "ם",
  " ",
  "\n",
  "A",
  "I",
  ".",
  ",",
  "?",
  "!",
  ":",
  "",
];
const WORDS = [
  "x".repeat(45),
  "שלום",
  "עולם.",
  "AI,",
  "כן?",
  "",
  "  ",
  "מבצע",
  "ענק!",
  "x;",
];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function alignmentOf(pick: ReturnType<typeof rng>) {
  const n = pick([0, 1, 4, 9, 16]);
  let t = pick([0, 0.2]);
  const chars: Array<unknown> = [];
  const starts: Array<unknown> = [];
  const ends: Array<unknown> = [];
  for (let i = 0; i < n; i++) {
    chars.push(pick([...CHARS, null]));
    starts.push(pick([t, t, t, "x", null, String(t)]));
    t += pick([0.05, 0.1, 0.4, 0.55, 0.9]);
    ends.push(pick([t, t, t - 0.3, undefined]));
  }
  const words = Array.from({ length: n }, (_, i) =>
    pick([
      null,
      { text: pick(WORDS), start: i * 0.3, end: i * 0.3 + pick([0.2, -0.1]) },
      { word: pick(WORDS), start_s: i * 0.4, end_s: i * 0.4 + 0.3 },
      { text: pick(WORDS), start: i * 0.9, end: i * 0.9 + 0.35 },
      { text: 7, start: "1.5", end: "x" },
      { text: pick(WORDS), start: i, end_s: i + 0.5 },
    ]),
  );
  return pick([
    null,
    "text",
    {},
    { words },
    { words: "no" },
    {
      characters: chars,
      character_start_times_seconds: starts,
      character_end_times_seconds: ends,
    },
    { characters: chars, character_start_times_seconds: starts },
    { characters: chars, character_end_times_seconds: ends },
  ]);
}

function runSeed(seed: number) {
  const pick = rng(seed);
  const fps = pick([24, 25, 30]);
  const timed = wordsFromAlignment(alignmentOf(pick));
  const framed = wordsToFrames(timed, fps, pick([undefined, 0, 12]));
  const spread = spreadWords(
    pick([
      null,
      "",
      "אחת",
      "אחת שתיים שלוש.",
      "a bb ccc dddd, eeeee f? g h i j k",
      `a ${"b".repeat(50)} c`,
      Array.from({ length: 70 }, (_, i) => `w${i}`).join(" "),
      undefined,
    ]),
    pick([0, 10]),
    pick([0, 3, 12, 40, 200, 400]),
  );
  const words = pick([framed, spread, [...framed, ...spread]]);
  return {
    timed,
    framed,
    spread,
    chunks: captionChunks(words, fps, pick([undefined, 5, 30, 90])),
  };
}

test("karaoke caption timing stays the same over 600 seeded runs", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 600; seed++) {
    hash.update(JSON.stringify(runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
