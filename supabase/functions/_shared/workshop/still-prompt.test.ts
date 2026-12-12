import { assertStrictEquals } from "jsr:@std/assert@1";
import { stillPrompt } from "./still-prompt.ts";

/** Pins stillPrompt over a seeded grid of pictures and looks, so moving it changes nothing. */

function rng(seed: number) {
  // Spread neighbouring seeds apart, or their first draws all land close together.
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function pick<T>(random: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(random() * list.length)];
}

const VISUALS = [
  "  a woman at a desk ",
  'a sign that says "פתוח עכשיו"',
  "a sign that says “sale” in neon",
  'two quotes "a" and "bb"',
  'an "ok" sign',
  'one "x" letter',
  "",
];
const BIBLES = ["", "   ", " flat pastel illustration, one red-haired woman "];
const SUFFIXES = ["", "Vertical 9:16.", "No logos."];
const FLAGS = [undefined, false, true];

function input(random: () => number) {
  return {
    visual: pick(random, VISUALS),
    look: { bible: pick(random, BIBLES) },
    userReferences: pick(random, [0, 1, 3]),
    hasAnchor: random() < 0.5,
    suffix: pick(random, SUFFIXES),
    sceneReference: pick(random, FLAGS),
    noText: pick(random, FLAGS),
  };
}

async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("stillPrompt keeps its prompts over 600 seeds", async () => {
  const prompts = Array.from({ length: 600 }, (_, seed) =>
    stillPrompt(input(rng(seed))),
  );
  assertStrictEquals(
    await digestOf(prompts),
    "f1aa0b58d88bb03ff6b5e8ecb3a591fa5de8568a9bb8ca0ab8b6a336b1b48ab4",
  );
});
