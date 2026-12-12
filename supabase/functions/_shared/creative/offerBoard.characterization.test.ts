// Characterization of the offer board: its layers for seeded copy, palettes and formats, and the
// text fitting behind them. Layer ids are random, so each is replaced by its position. The digest
// pins 600 seeded runs, so moving this code cannot change it.
import { assertStrictEquals } from "jsr:@std/assert@1";
import { buildOfferBoardLayers } from "./offerBoard.ts";
import { footerModules, parseOfferBullets } from "./offer-board/modules.ts";
import { fitCta, fitFontSize, wrapLines } from "./offer-board/text-fit.ts";
import { digestOf } from "../workshop/tools/recording-db.test-fixture.ts";

const DIGEST =
  "06cc3bb6bfc895a4355cb5510c573a2a37b19bef484a2604e4bb81d6e62cfd71";
const PHRASES = [
  "",
  "חיפוש AI",
  "בדיקת אתר מקיפה",
  "אסטרטגיה",
  "ליווי",
  "WhatsApp",
  "שיחה",
  "טלפון",
  "x",
  "תוכן שיווקי שמביא לקוחות חדשים כל יום",
  "Search Google",
  "audit",
  "AI כלים",
  "מחיר הוגן",
  "זמינות",
  "שירות 24/7 תמיד",
  "a".repeat(16),
  "b".repeat(17),
  "c".repeat(40),
  "d".repeat(42),
  "e".repeat(43),
  "aa bbb cccc ddddd",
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
  function some() {
    return Array.from({ length: pick([0, 1, 2, 3, 5]) }, () => pick(PHRASES));
  }
  const copy = some()
    .map((line) => `${pick(["- ", "* ", "• ", "✓", "", "  -"])}${line}`)
    .join("\n");
  const layers = buildOfferBoardLayers({
    headline: pick([undefined, "", ...PHRASES]),
    sub: pick([undefined, "", ...PHRASES]),
    bullets: pick([undefined, some()]),
    cta: pick([
      undefined,
      "",
      "השאירו פרטים עכשיו ותקבלו הצעה מיוחדת",
      "דברו איתנו",
    ]),
    footerTitle: pick([undefined, "", "מה בחבילה?"]),
    palette: {
      headline: "#111",
      body: "#222",
      pill: "#333",
      pillText: "#fff",
      cta: pick(["", "#0ea5e9"]),
      ctaText: pick(["", "#000"]),
      band: "#444",
      extrude: "#555",
    },
    logoUrl: pick([undefined, "https://logo.test/a.png"]),
    format: pick(["1:1", "4:5", "9:16", "16:9"]),
  }).map((layer, index) => ({ ...layer, id: index }));
  const text = pick(
    PHRASES.concat(["a\nbb bbbbbbbbbbbbbbbbbbbbbb", "  many   spaces  "]),
  );
  return {
    layers,
    bullets: parseOfferBullets(copy),
    modules: footerModules(pick([undefined, some()])),
    font: fitFontSize(text, pick([10, 40, 100]), pick([15, 36]), pick([8, 12])),
    wrap: wrapLines(
      text,
      pick([4, 5, 6, 7, 8, 10, 12, 16, 28]),
      pick([undefined, 1, 2, 3]),
    ),
    cta: fitCta(text, pick([undefined, 5, 12, 26])),
  };
}

Deno.test("the offer board stays the same over 600 seeded runs", async () => {
  const runs = [];
  for (let seed = 0; seed < 600; seed++) {
    runs.push(runSeed(seed));
  }
  assertStrictEquals(await digestOf(runs), DIGEST);
});
