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
    "GET manus_tasks": [
      {
        task_id: "old",
        task_url: "https://m/old",
        share_url: "https://m/olds",
        prompt: "earlier",
        created_at: "2026-12-11T05:00:00Z",
        status: "running",
        tool: "ask_manus",
      },
    ],
    "GET tenant_integrations": [{ api_key: "tk", settings: {} }],
  },
  dup: {
    ...conn([
      { tenant_id: "t1", agent_id: null },
      { tenant_id: "t1", agent_id: "a2" },
    ]),
    "GET tenant_integrations": [{ settings: { api_key: "sk2" } }],
  },
  multi: conn([one, { tenant_id: "t2", agent_id: "a1" }]),
  rpcObj: {
    ...conn([one]),
    "GET manus_tasks": [
      { task_id: "old2", created_at: "2026-12-01T05:00:00Z" },
    ],
  },
};

const ENVS: Array<Record<string, string>> = [
  {},
  { MANUS_API_KEY: "g" },
  {
    MANUS_API_KEY: "g",
    MANUS_DEFAULT_TENANT_ID: "t9",
    MANUS_MCP_BEARER: "bb",
    MANUS_PROJECT_ID: "p",
  },
];

const FIRES: Array<Fire | undefined> = [
  undefined,
  { s: 500, b: { error: { message: "down" } } },
  { s: 200, b: "not json" },
  { s: 200, b: { task_id: "t2" } },
  { s: 200, b: {} },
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
  tool("request_dev_task", { task: "y", branch: "develop" }),
  tool("request_dev_task", {}),
  tool("ask_manus", {
    request: "research",
    context: "c",
    agent_profile: "manus-2",
  }),
  tool("ask_manus"),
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
      for (const [fi, fire] of FIRES.entries()) {
        const send = FIRES[(fi + 1) % FIRES.length];
        for (const c of CALLS) {
          for (const bearer of [null, "bb", "zz"]) {
            out.push({
              env,
              data,
              fire,
              send,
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
    fail: ["POST manus_tasks", "GET manus_tasks", "PATCH manus_tasks"],
    rpc: { jsonrpc: "2.0", id: 1, ...CALLS[3] },
    bearer: "bb",
  });
  return out;
}
