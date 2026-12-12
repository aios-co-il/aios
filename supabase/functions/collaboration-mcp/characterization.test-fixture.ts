// Scenarios for handler.characterization.test.ts: the bearer gate, the
// bearer's tenant, the transports and every tool against rows, empty tables
// and failing tables.

import {
  CALLS,
  CONN_KEY,
  CONNECTIONS,
  DATA,
  FAILS,
} from "./characterization-data.test-fixture.ts";
import type { Scenario } from "./characterization-network.test-fixture.ts";

const B = "b1";
const ENVS: Array<Record<string, string>> = [
  {},
  { COLLABORATION_MCP_BEARER: B },
  { CURSOR_MCP_BEARER: B },
  { GROK_MCP_BEARER: B },
  { CARMEN_MCP_BEARER: B },
  { COLLABORATION_MCP_BEARER: "other", CARMEN_MCP_BEARER: B },
  { COLLABORATION_MCP_BEARER: "  " },
];
const BEARERS: Array<string | null> = [null, "", B, "other", "B1", " b1"];
const DEFAULTS: Array<Record<string, string>> = [
  {},
  { COLLABORATION_DEFAULT_TENANT_ID: "t9" },
  { CURSOR_DEFAULT_TENANT_ID: "t8" },
  { COLLABORATION_DEFAULT_TENANT_ID: "t9", CURSOR_DEFAULT_TENANT_ID: "t8" },
];

const rpc = (method: string, params?: Record<string, unknown>, id = 1) => ({
  jsonrpc: "2.0",
  id,
  method,
  ...(params ? { params } : {}),
});
const call = (name: string, args: Record<string, unknown>) =>
  rpc("tools/call", { name, arguments: args });

const GROK = { "user-agent": "GrokBot/1.0" };
const SSE = { accept: "text/event-stream" };
const TRANSPORT: Array<Partial<Scenario>> = [
  { method: "OPTIONS" },
  { method: "GET" },
  { method: "GET", path: "/mcp" },
  { method: "GET", path: "/mcp/", headers: { accept: "application/json" } },
  { method: "PUT" },
  { method: "DELETE", path: "/mcp" },
  { method: "PATCH", path: "/mcp" },
  { rpc: rpc("initialize") },
  { rpc: rpc("initialize", { protocolVersion: "2025-03-26" }) },
  { rpc: rpc("notifications/initialized") },
  { rpc: rpc("tools/list") },
  { rpc: { jsonrpc: "2.0", method: "tools/list" } },
  { rpc: rpc("resources/list", undefined, 7) },
  { rpc: rpc("tools/call") },
  { path: "/mcp", rpc: rpc("initialize") },
  { path: "/mcp", rpc: rpc("tools/list") },
  { path: "/mcp", rpc: rpc("nope") },
  { path: "/mcp", rpc: rpc("notifications/initialized") },
  { path: "/mcp", raw: "{bad" },
  { raw: "{bad" },
  {
    bearer: null,
    headers: { authorization: "bearer   b1  " },
    rpc: rpc("tools/list"),
  },
  { path: "/mcp", headers: SSE, rpc: rpc("tools/list") },
  { headers: SSE, rpc: rpc("tools/list") },
  {
    path: "/mcp",
    headers: { ...GROK, "mcp-session-id": "s1" },
    rpc: rpc("tools/list"),
  },
  {
    path: "/mcp",
    headers: GROK,
    rpc: rpc("initialize", { protocolVersion: "x" }),
  },
  { path: "/mcp", headers: GROK, rpc: rpc("initialize") },
  { headers: GROK, rpc: rpc("tools/list") },
  { headers: GROK, rpc: rpc("initialize") },
  { path: "/mcp", headers: GROK, rpc: call("list_agents", {}) },
  { path: "/mcp", rpc: call("claim_task", { agent: "codex", task_id: "k1" }) },
  { path: "/mcp", headers: SSE, rpc: call("nope", {}) },
];

/** Every scenario, in a fixed order. */
export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  const ok = { ...DATA.ok, [CONN_KEY]: CONNECTIONS.one };
  for (const env of ENVS) {
    for (const bearer of BEARERS) {
      out.push({ env, bearer, data: ok, rpc: rpc("tools/list") });
      out.push({ env, bearer, data: ok, method: "OPTIONS" });
      out.push({ env, bearer, data: ok, path: "/mcp", rpc: rpc("initialize") });
    }
  }
  const env = { COLLABORATION_MCP_BEARER: B };
  for (const defaults of DEFAULTS) {
    for (const conn of Object.values(CONNECTIONS)) {
      const data = { ...DATA.ok, [CONN_KEY]: conn };
      for (const c of [call("list_agents", {}), call("list_tasks", {})]) {
        out.push({ env: { ...env, ...defaults }, bearer: B, data, rpc: c });
      }
      out.push({
        env: { ...env, ...defaults },
        bearer: B,
        data,
        fail: [CONN_KEY],
        rpc: call("list_agents", {}),
      });
    }
  }
  for (const conn of [CONNECTIONS.one, CONNECTIONS.none]) {
    for (const t of TRANSPORT) {
      out.push({
        env,
        bearer: B,
        data: { ...DATA.ok, [CONN_KEY]: conn },
        ...t,
      });
    }
    for (const rows of Object.values(DATA)) {
      for (const fail of FAILS) {
        for (const [name, args] of CALLS) {
          out.push({
            env,
            bearer: B,
            data: { ...rows, [CONN_KEY]: conn },
            fail,
            rpc: call(name, args),
          });
        }
      }
    }
  }
  return out;
}
