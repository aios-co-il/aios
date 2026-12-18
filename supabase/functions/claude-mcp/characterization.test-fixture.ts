// Scenarios for handler.characterization.test.ts: every env set, data set,
// routine answer, JSON-RPC call and bearer, plus raw-request edge cases.
import type {
  Fire,
  Scenario,
} from "./characterization-network.test-fixture.ts";

const conn = (rows: Array<unknown>) => ({ "GET agent_mcp_connections": rows });
const one = { tenant_id: "t1", agent_id: "a1" };

const DATA: Record<string, Record<string, unknown>> = {
  none: {},
  one: {
    ...conn([one]),
    "GET claude_dispatches": [
      {
        tool: "ask_claude",
        request_text: "earlier",
        session_url: "https://s0",
        created_at: "2026-12-10T10:00:00Z",
        branch: "b",
      },
    ],
    "POST rpc/claim_claude_dev_dispatch": [
      { claimed: true, dispatch_id: "d1" },
    ],
  },
  dup: {
    ...conn([
      { tenant_id: "t1", agent_id: null },
      { tenant_id: "t1", agent_id: "a2" },
    ]),
    "POST rpc/claim_claude_dev_dispatch": [
      { claimed: false, session_url: "https://old" },
    ],
  },
  multi: conn([one, { tenant_id: "t2", agent_id: "a1" }]),
  rpcObj: {
    ...conn([one]),
    "POST rpc/claim_claude_dev_dispatch": { claimed: true, dispatch_id: "d2" },
  },
};

const ENVS: Array<Record<string, string>> = [
  {},
  { CLAUDE_ROUTINE_ID: "r", CLAUDE_ROUTINE_TOKEN: "k" },
  {
    CLAUDE_ROUTINE_ID: "r",
    CLAUDE_ROUTINE_TOKEN: "k",
    CLAUDE_DEV_ROUTINE_ID: "rd",
    CLAUDE_DEV_ROUTINE_TOKEN: "kd",
    CLAUDE_DEFAULT_TENANT_ID: "t9",
    CLAUDE_MCP_BEARER: "bb",
  },
];

const FIRES: Array<Fire | undefined> = [
  undefined,
  { s: 500, b: { error: { message: "down" } } },
  { s: 200, b: "not json" },
  { s: 200, b: { claude_code_session_id: "sid" } },
  { s: 403, b: "plain" },
];

const tool = (name: string, args?: Record<string, unknown>) => ({
  method: "tools/call",
  params: args === undefined ? { name } : { name, arguments: args },
});

const CALLS: Array<Record<string, unknown>> = [
  tool("request_dev_task", {
    task: "fix it",
    branch: "develop",
    context: "ctx",
  }),
  tool("request_dev_task", { task: "x".repeat(70000) }),
  tool("request_dev_task", {}),
  tool("ask_claude", { request: "research", context: "c" }),
  tool("ask_claude"),
  tool("nope"),
  tool("toString"),
  { method: "initialize" },
  { method: "ping" },
  { method: "tools/list" },
  { method: "initialized" },
  { method: "bogus" },
];

/** 2,704 scenarios: the full grid plus method, parse and failed-write cases. */
export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  for (const env of ENVS) {
    for (const data of Object.values(DATA)) {
      for (const fire of FIRES) {
        for (const c of CALLS) {
          for (const bearer of [null, "bb", "zz"]) {
            out.push({
              env,
              data,
              fire,
              rpc: { jsonrpc: "2.0", id: 7, ...c },
              bearer,
            });
          }
        }
      }
    }
  }
  for (const method of ["GET", "OPTIONS"]) {
    out.push({ env: ENVS[0], data: {}, method });
  }
  out.push({ env: ENVS[0], data: {}, raw: "{" });
  out.push({
    env: ENVS[2],
    data: DATA.one,
    fail: ["POST claude_dispatches", "GET claude_dispatches"],
    rpc: { jsonrpc: "2.0", id: 1, ...CALLS[3] },
    bearer: "bb",
  });
  return out;
}
