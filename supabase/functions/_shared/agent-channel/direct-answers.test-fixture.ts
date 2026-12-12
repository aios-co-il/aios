// Answer lists and stored rows the direct.ts characterization scenarios pick from.

import type { Answer } from "./direct-network.test-fixture.ts";
export const FNS: Array<[string, Array<string>]> = [
  ["cloud", ["cursor", "grok", "codex"]],
  ["seat", ["codex", "chatgpt", "cursor", "grok", "claude"]],
  ["claude", ["claude"]],
  ["chatgpt", ["chatgpt"]],
  ["workspace", ["codex", "chatgpt"]],
];

export const CONTENT = [
  "hi there",
  "שלום כרמן, תבדקי את הקמפיין",
  "x".repeat(260),
  "",
];
export const TRIGGERS = ["agtch_abc123", "agt_wrong", "", "trg-not-valid!"];
export const TOKENS = ["wa-token", "sk-platform", ""];

const OK_AGENT = {
  s: 200,
  b: { id: "bc-new1", target: { url: "https://cursor.com/agents/bc-new1" } },
};
export const CURSOR: Array<Answer> = [
  OK_AGENT,
  { s: 409, b: { error: { message: "busy" } } },
  { s: 404, b: "gone" },
  { s: 500, b: { error: { message: "usage-based spend limit" } } },
  { s: 200, b: "not json" },
];
export const CLAUDE: Array<Answer> = [
  {
    s: 200,
    b: {
      claude_code_session_id: "cse_1",
      claude_code_session_url: "https://claude.ai/code/cse_1",
    },
  },
  { s: 200, b: { claude_code_session_id: "cse_2" } },
  { s: 200, b: "[]" },
  { s: 403, b: "forbidden" },
];
export const WORKSPACE: Array<Answer> = [
  {
    s: 200,
    b: { run_id: "run_1", conversation_url: "https://chatgpt.com/c/1" },
  },
  { s: 200, b: {} },
  { s: 401, b: { error: { message: "bad token" } } },
];
export const GROK: Array<Answer> = [
  { s: 200, b: { id: "grok-1", url: "https://grok.test/r/1" } },
  { s: 500, b: { message: "down" } },
];

export const SESSION_ROW = {
  id: "sess-old",
  external_session_id: "bc-open7",
  external_run_id: null,
  external_url: "https://cursor.com/agents/bc-open7",
  conversation_key: null,
  status: "running",
  metadata: { a: 1 },
};
