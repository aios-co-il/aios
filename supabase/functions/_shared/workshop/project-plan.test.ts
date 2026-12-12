import { assertStrictEquals } from "jsr:@std/assert@1";
import { planProject, type StartProjectInput } from "./project-plan.ts";

/** Pins planProject over a seeded grid of briefs and model hints, so moving it changes nothing. */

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

const BRIEFS = [
  "",
  "  ",
  "סרטון של 30 שניות לקליניקה",
  "סרטון של 2 דקות, רילס",
  "קמפיין לחנות נעליים בפיד וסטורי",
  "מודעה ריבוע ליוטיוב",
  "דף נחיתה עם סרטון לקליניקה",
  "צרי סרטון לקידום עמוד נחיתה",
  "תסריט לסרט על כרמן, חצי דקה",
  "מודעות ממומנות 16:9 ו-4:5.",
  "Create a landing page promo video",
  "a tiktok reel of 7 sec!",
];
const KINDS = [undefined, "video", "static", "campaign", "landing"] as const;
const FORMATS = [
  undefined,
  [],
  ["9:16"],
  ["4:5", "1:1"],
  ["2:3", "16:9"],
  ["x"],
];
const DURATIONS = [undefined, 0, 2.4, 15, 44.6, 200, Number.NaN];
const TEXTS = [undefined, "", "  ", " כותרת ", "cinematic"];

function input(random: () => number): StartProjectInput {
  const value: StartProjectInput = { brief: pick(random, BRIEFS) };
  const kind = pick(random, KINDS);
  if (kind) {
    value.kind = kind;
  }
  const formats = pick(random, FORMATS);
  if (formats) {
    value.formats = formats;
  }
  const duration = pick(random, DURATIONS);
  if (duration !== undefined) {
    value.duration_s = duration;
  }
  const title = pick(random, TEXTS);
  if (title !== undefined) {
    value.title = title;
  }
  const style = pick(random, TEXTS);
  if (style !== undefined) {
    value.visual_style = style;
  }
  return value;
}

async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("planProject keeps its plans over 600 seeds", async () => {
  const plans = Array.from({ length: 600 }, (_, seed) => {
    const one = input(rng(seed));
    return { one, plan: planProject(one) };
  });
  assertStrictEquals(
    await digestOf(plans),
    "9226d6267c2bcbbe841aad327a1965811b3ddd5f40767753c7c1ef4f1e5233bc",
  );
});
