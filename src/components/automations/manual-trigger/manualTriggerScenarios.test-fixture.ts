/**
 * Seeded scenarios for the manual-trigger dialog: the trigger-automation
 * replies to queue, the user and flow-steps answers, and the keystrokes and
 * clicks to play.
 */
export type Step =
  | { kind: "type"; text: string }
  | { kind: "key"; key: string; ctrl?: boolean; meta?: boolean }
  | { kind: "click" }
  | { kind: "reopen" }
  | { kind: "hold" }
  | { kind: "release" };

export interface Scenario {
  email: string | null;
  getUserThrows: boolean;
  stepsError: boolean;
  replies: Array<unknown>;
  steps: Array<Step>;
}

const STEP_ROWS = [
  undefined,
  [],
  [{ action_type: "agent", success: true }],
  [
    { action_type: "email", success: true },
    { action_type: "agent", success: false, error: "x" },
    { action_type: "webhook", success: false, error: "boom" },
  ],
];
const RESPONSES = [
  null,
  {},
  { results: [] },
  { results: [{ response: { output: "done" } }] },
  { results: [{ output: "raw" }] },
  { results: [{ response: {} }] },
];
const COMMANDS = ["", "   ", "שלח מעקב", "  run now  ", "a\nb"];

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

function reply(r: () => number): unknown {
  const roll = r();
  if (roll < 0.08) {
    return "throw";
  }
  if (roll < 0.16) {
    return { data: null, error: { message: "edge failed" } };
  }
  if (roll < 0.55) {
    const flow = {
      flow: pick(r, [true, 1, "yes"]),
      steps: pick(r, STEP_ROWS),
      ...(r() < 0.5 ? { agent_output: pick(r, ["agent says hi", ""]) } : {}),
    };
    const wrapped = r() < 0.7 ? { response: flow } : flow;
    return { data: { results: [wrapped] }, error: null };
  }
  return { data: pick(r, RESPONSES), error: null };
}

function step(r: () => number): Step {
  const roll = r();
  if (roll < 0.35) {
    return { kind: "type", text: pick(r, COMMANDS) };
  }
  if (roll < 0.6) {
    return {
      kind: "key",
      key: pick(r, ["Enter", "Enter", "a"]),
      ctrl: r() < 0.4,
      meta: r() < 0.2,
    };
  }
  if (roll < 0.85) {
    return { kind: "click" };
  }
  if (roll < 0.9) {
    return { kind: "reopen" };
  }
  return { kind: r() < 0.5 ? "hold" : "release" };
}

/** Build scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed + 7);
  const steps = Array.from({ length: 3 + Math.floor(r() * 7) }, () => step(r));
  return {
    email: r() < 0.8 ? "u@x.co" : null,
    getUserThrows: r() < 0.05,
    stepsError: r() < 0.2,
    replies: Array.from({ length: 4 }, () => reply(r)),
    steps: [{ kind: "type", text: pick(r, COMMANDS.slice(2)) }, ...steps],
  };
}
