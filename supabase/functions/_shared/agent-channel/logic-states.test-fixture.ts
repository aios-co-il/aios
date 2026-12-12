// Parliament states for logic.characterization.test.ts.
// deno-lint-ignore-file no-explicit-any

const seat = (provider: string, extra: Record<string, unknown> = {}) => ({
  provider,
  ...extra,
});
export const STATES: Array<any> = [
  {
    round: 1,
    max_rounds: 1,
    seats: {},
    status: "round1",
    topic: "T",
    tools: "read_only",
  },
  {
    round: 1,
    max_rounds: 2,
    seats: { cursor: seat("cursor", { round1: "a" }), grok: seat("grok") },
    status: "round1",
    topic: "נושא",
    tools: "read_only",
  },
  {
    round: 1,
    max_rounds: 1,
    seats: {
      cursor: seat("cursor", { round1: "a" }),
      grok: seat("grok", { failed: true, error: "x" }),
    },
    status: "round1",
    topic: "T",
    tools: "write",
  },
  {
    round: 2,
    max_rounds: 2,
    seats: {
      cursor: seat("cursor", {
        round1: "a".repeat(900),
        round2: "c".repeat(500),
      }),
      codex: seat("codex", { round1: "b" }),
    },
    status: "round2",
    topic: "T",
    tools: "read_only",
  },
  {
    round: 2,
    max_rounds: 2,
    seats: { cursor: seat("cursor", { failed: true }) },
    status: "synthesizing",
    topic: "T",
    tools: "read_only",
  },
  {
    round: 2,
    max_rounds: 2,
    seats: { grok: seat("grok", { round1: "z" }) },
    status: "done",
    topic: "T",
    tools: "read_only",
  },
  {
    round: 1,
    max_rounds: 1,
    seats: { grok: seat("grok", { round1: "z" }) },
    status: "cancelled",
    topic: "T",
    tools: "read_only",
  },
];
