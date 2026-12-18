// Characterization of how motion captions break narration into clauses, phrases and lines.
// The digest pins 600 seeded runs, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import {
  lineCharsFor,
  motionCaptions,
} from "../src/compose/motion-captions.ts";
import { phraseLines, phraseSizes } from "../src/compose/motion-phrases.ts";

const DIGEST =
  "8677fc090989573096c7919713c022dda9cdb5aa11e2ecd031f1301d3a13e9cb";
const WORDS = [
  "של",
  "את",
  "עם",
  "כל",
  "העסק",
  "שלך",
  "מנהלת",
  "השיווק,",
  "היום.",
  "באמת!",
  "למה?",
  "ה-AI",
  "SEO",
  "24/7",
  "100%",
  "—",
  "-",
  '"קרמן"',
  "(לקוחות)",
  "כרמן;",
  "Carmen",
  "Marketing",
  "OS:",
  "מבצע…",
  "ענק",
  "1,200",
  "בדיוק",
  "חינם",
  "פשוט",
  "  ",
];
const ASPECTS = ["9:16", "4:5", "1:1", "16:9", "3:2", ""];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function runSeed(seed: number) {
  const pick = rng(seed);
  const count = pick([0, 1, 2, 3, 4, 5, 6, 7, 9, 12, 17, 25]);
  const fps = pick([24, 25, 30, 60]);
  const words: Array<{ text: string; startFrame: number; endFrame: number }> =
    [];
  let frame = pick([0, 3, 40]);
  for (let i = 0; i < count; i++) {
    const length = pick([1, 4, 6, 9, 15]);
    words.push({
      text: pick(WORDS),
      startFrame: frame,
      endFrame: frame + length,
    });
    frame += pick([
      0,
      length,
      length + 1,
      length + 2,
      length + 5,
      length + 8,
      length + 11,
      length + 20,
      length + 40,
    ]);
  }
  if (pick([true, false])) {
    words.reverse();
  }
  const breaks = Array.from({ length: pick([0, 1, 2, 3]) }, () =>
    pick([0, 5, 12, 30, 60, 90, 140]),
  );
  const scenes = Array.from({ length: pick([0, 1, 2]) }, () => ({
    startFrame: pick([0, 20, 70, 130]),
    title: pick(["מבצע ענק היום", "Carmen Marketing", null, 42, "שיווק חכם"]),
  }));
  const aspect = pick(ASPECTS);
  const options = {
    fps,
    breaks,
    scenes,
    brand: pick(["", "Carmen", "כרמן שיווק"]),
    ...(pick([true, false]) ? { endFrame: pick([10, 60, 200]) } : {}),
    ...(pick([true, false]) ? { maxLineChars: lineCharsFor(aspect) } : {}),
  };
  const texts = words.map((word) => word.text);
  const widths = Array.from({ length: pick([0, 1, 2, 3, 4, 5]) }, () =>
    pick([1, 2, 3, 5, 6.5, 8, 12]),
  );
  const maxLineChars = pick([5, 10, 15, 30]);
  return {
    captions: motionCaptions(words, options),
    sizes: phraseSizes(texts),
    lines: phraseLines(widths, maxLineChars),
    lineChars: lineCharsFor(aspect),
  };
}

test("motion caption phrasing stays the same over 600 seeded runs", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 600; seed++) {
    hash.update(JSON.stringify(runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});

test("a leaning word does not end a phrase when it can help it", () => {
  expect(phraseSizes("אני מנהלת השיווק של העסק שלך היום".split(" "))).toEqual([
    3, 4,
  ]);
});
