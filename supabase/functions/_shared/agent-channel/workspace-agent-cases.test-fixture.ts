// Seeded inputs for workspace-agent.characterization.test.ts.
import { pick, prng } from "./direct-worlds.test-fixture.ts";

type Provider = "chatgpt" | "codex";
type Reply = { s: number; b: string } | "throw" | "abort";

const TRIGGERS = [
  "",
  "agtch_abc123",
  "'agtch_q1'",
  "agt_wrong",
  "123e4567-e89b-42d3-a456-426614174000",
  ' "123E4567-E89B-42D3-A456-426614174000" ',
  "trg not valid",
];
const TOKENS = ["", "  ", "wa-token", "sk-platform", " ws-tok "];
const KEYS = [
  "CHATGPT_WORK_AGENT_TRIGGER_ID",
  "CHATGPT_WORK_AGENT_API_TRIGGER_ID",
  "WORKSPACE_AGENT_TRIGGER_ID",
  "CHATGPT_WORK_AGENT_WORKFLOW_ID",
  "CHATGPT_WORK_AGENT_TOKEN",
  "CHATGPT_WORK_AGENT_ACCESS_TOKEN",
  "CODEX_WORK_AGENT_TRIGGER_ID",
  "CODEX_WORK_AGENT_TOKEN",
];
const REPLIES: Array<Reply> = [
  { s: 202, b: "" },
  {
    s: 200,
    b: '{"conversation_url":"https://chatgpt.com/c/1","agent_trigger_run_id":"run-1"}',
  },
  { s: 201, b: '{"url":"https://chatgpt.com/c/2","id":"r2"}' },
  { s: 200, b: "not json" },
  { s: 404, b: "not_found" },
  { s: 401, b: "nope" },
  { s: 409, b: "busy" },
  { s: 500, b: "x".repeat(400) },
  { s: 503, b: "down" },
  "throw",
  "abort",
];

export function workspaceCase(seed: number) {
  const r = prng(seed + 23);
  const provider: Provider = pick(r, ["chatgpt", "codex"]);
  const env: Record<string, string | undefined> = {};
  for (const k of KEYS) {
    if (r() < 0.35) {
      env[k] = k.endsWith("TOKEN") ? pick(r, TOKENS) : pick(r, TRIGGERS);
    }
  }
  const replies = [pick(r, REPLIES), pick(r, REPLIES)];
  return {
    provider,
    env,
    triggerId: pick(r, TRIGGERS),
    token: pick(r, TOKENS),
    status: pick(r, [0, 400, 401, 403, 404, 409, 500]),
    raw: pick(r, ["", "Not Found", "y".repeat(300), "ok"]),
    input: pick(r, ["", "   ", "do the task"]),
    beta: pick(r, [undefined, true, false]),
    timeoutMs: pick(r, [undefined, 1000, 2500]),
    fetchFor(calls: Array<unknown>): typeof fetch {
      let n = 0;
      return ((url: string, init: RequestInit) => {
        calls.push({ url, ...init, signal: !!init.signal });
        const reply = replies[Math.min(n++, replies.length - 1)];
        if (reply === "throw") {
          return Promise.reject(new TypeError("connection reset"));
        }
        if (reply === "abort") {
          return Promise.reject(new DOMException("aborted", "AbortError"));
        }
        return Promise.resolve(new Response(reply.b, { status: reply.s }));
      }) as unknown as typeof fetch;
    },
  };
}
