// Characterization of the briefing gate: which brief questions Carmen asks, reads or answers
// herself, over seeded looks, answers and modes. The digest pins 600 seeded inputs, so moving
// this code cannot change it.
import { assertStrictEquals } from "jsr:@std/assert@1";
import { briefingGate, type BriefingInput } from "./briefing.ts";
import { FILM_CHOICES, STYLE_CHOICES } from "./briefing-choices.ts";
import { REFERENCE } from "./brief-answers.ts";
import { digestOf } from "./tools/recording-db.test-fixture.ts";

const DIGEST =
  "77fbe933da9541e0f2eb8ca45f9fefe19b899aa22d954164f4a22a2e478cfa97";
const ENGINES = ["google", "elevenlabs", "higgsfield", "openai"] as const;

function picker(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function inputOf(seed: number): BriefingInput {
  const pick = picker(seed);
  const kind = pick(["video", "static"] as const);
  const labels = [
    ...STYLE_CHOICES[kind].map((choice) => choice.label),
    ...FILM_CHOICES.map((choice) => choice.label),
    REFERENCE,
    "משהו אחר",
  ];
  const answers: Record<string, string> = {};
  for (let i = 0; i < pick([0, 0, 1, 2, 4]); i++) {
    answers[pick(labels)] = pick([
      "כן",
      "קצב מהיר",
      "  ",
      "https://ref.test/a.png",
    ]);
  }
  const optional = <T>(value: T) => (pick([true, false]) ? value : undefined);
  return {
    look: {
      bible: pick([
        "",
        "  ",
        "Warm light, a woman in her forties, flat colours",
      ]),
      references: pick([[], [], ["ref-1"]]),
      film: pick(["", " ", "Fast cuts, upbeat"]),
    },
    styleApproved: pick([true, false]),
    connected: pick([null, [], ["google"], [...ENGINES]]),
    engine: pick([null, "google", "openai"]),
    kind,
    needsEngine: pick([true, false]),
    needsStyle: optional(pick([true, false])),
    answers: optional(answers),
    asked: optional(pick([true, false])),
    read: optional(pick([true, false])),
    auto: optional(pick([true, false])),
  };
}

Deno.test(
  "the briefing gate stays the same over 600 seeded inputs",
  async () => {
    const runs = [];
    for (let seed = 0; seed < 600; seed++) {
      runs.push(briefingGate(inputOf(seed)));
    }
    assertStrictEquals(await digestOf(runs), DIGEST);
  },
);
