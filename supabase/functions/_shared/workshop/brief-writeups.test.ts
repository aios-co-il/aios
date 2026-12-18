import { assertStrictEquals } from "jsr:@std/assert@1";
import type { BriefAnswers } from "./brief-answers.ts";
import { filmFromAnswers, styleFromAnswers } from "./brief-writeups.ts";
import { FILM_CHOICES, STYLE_CHOICES } from "./briefing-choices.ts";

/** Pins the film and style write-ups over seeded answer sets, so moving them changes nothing. */

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function pick<T>(random: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(random() * list.length)];
}

/** Each question under its own label or another name of the same topic, or a stray label. */
const ALIASES: Record<string, Array<string>> = {
  סיום: ["סגיר", "קריאה לפעולה", "CTA"],
  קול: ["קריינות", "קריין"],
  מראה: ["סגנון חזותי", "לוק"],
  מוזיקה: ["מוסיקה"],
  צבעים: ["פלטת צבעים"],
  קצב: ["טמפו"],
};
const LABELS = [
  ...new Set(
    [...STYLE_CHOICES.video, ...STYLE_CHOICES.static, ...FILM_CHOICES].map(
      (choice) => choice.label,
    ),
  ),
];
const ANSWERS = ["", "רגוע", "מהיר ואנרגטי", "x", "צילום"];

function answers(random: () => number): BriefAnswers {
  const set: BriefAnswers = {};
  for (const label of LABELS) {
    if (random() < 0.25) {
      continue;
    }
    const names = [label, ...(ALIASES[label] ?? [])];
    set[pick(random, names)] = pick(random, ANSWERS);
  }
  if (random() < 0.3) {
    set["שאלה אחרת"] = "משהו";
  }
  return set;
}

async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test(
  "film and style write-ups keep their text over 600 seeds",
  async () => {
    const results = Array.from({ length: 600 }, (_, seed) => {
      const set = answers(rng(seed));
      return {
        film: filmFromAnswers(set),
        video: styleFromAnswers(set, "video"),
        still: styleFromAnswers(set, "static"),
      };
    });
    assertStrictEquals(results.filter((one) => one.film).length > 20, true);
    assertStrictEquals(
      await digestOf(results),
      "9539b87e024cf85700392dd030ba1c91fcf6ca6c7b90e2c79d4cb8e3dab5473f",
    );
  },
);
