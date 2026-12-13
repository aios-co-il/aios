// Inputs for logic.characterization.test.ts: providers, texts, configs,
// parliament states, callback origins and brain-route rows.
// deno-lint-ignore-file no-explicit-any

export const PROVIDERS: Array<any> = [
  "cursor",
  "grok",
  "codex",
  "claude",
  "chatgpt",
  "internal",
  "parliament",
  "model",
  "unknown",
  "",
];

const ID = "0A1B2C3D-4E5F-4a6b-8c7d-9E0F1A2B3C4D";
export const TEXTS: Array<any> = [
  "",
  null,
  undefined,
  `conversation_id: ${ID}`,
  `CONVERSATION_ID:${ID.toLowerCase()} rest`,
  `{"conversation_id": "${ID}"}`,
  `{"conversation_id":"not-a-uuid-value-of-36-chars-xxxxxxxx"}`,
  `see ${ID} and 11111111-2222-3333-4444-555555555555`,
  "no ids here",
  `conversation_id: ${"g".repeat(36)}`,
];

export { STATES } from "./logic-states.test-fixture.ts";

export const CONFIGS: Array<any> = [
  null,
  undefined,
  {},
  { seats: ["claude", "chatgpt"] },
  { seats: ["cursor", "bogus", "grok", "codex", "claude", "chatgpt"] },
  { seats: [] },
  { seats: ["bogus"] },
  { seats: "cursor" },
  { rounds: 2 },
  { rounds: 5 },
  { rounds: 0 },
  { rounds: "1.9" },
  { rounds: "x" },
  { rounds: Infinity },
  { rounds: null },
];

export const ORIGINS: Array<any> = [
  null,
  undefined,
  "chatgpt",
  "codex",
  "cursor",
  "internal",
  "parliament",
  "model",
  "bogus",
];

const row = (route_type: unknown, provider: unknown, config: unknown) => ({
  id: "r1",
  slug: "s",
  route_type,
  provider,
  config,
});
export const ROUTES: Array<any> = [
  null,
  row("internal", null, { a: 1 }),
  row("direct_channel", "cursor", null),
  row("parliament", "parliament", [1, 2]),
  row("direct_channel", "model", {}),
  row("other", "cursor", {}),
  row("direct_channel", "chatgpt", "str"),
];

export const CONTEXTS: Array<any> = [
  null,
  undefined,
  "s",
  5,
  { run: 1 },
  [1],
  { parliament: 0 },
];
