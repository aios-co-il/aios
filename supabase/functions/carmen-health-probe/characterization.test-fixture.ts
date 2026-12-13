// Scenarios for handler.characterization.test.ts (env keys, stored data,
// provider answers, failures and digest delivery).
// deno-lint-ignore-file no-explicit-any
import type {
  Answer,
  Scenario,
} from "./characterization-network.test-fixture.ts";

const llm = (settings: unknown) => ({
  "GET tenant_integrations": (u: URL) => {
    const type = u.searchParams.get("integration_type");
    if (type === "eq.llm") {
      return [{ settings }];
    }
    if (type === "eq.manus_wa") {
      return [
        { tenant_id: "t1", api_key: "k", settings: { instance_id: "i1" } },
        { tenant_id: "t2", api_key: null, settings: {} },
      ];
    }
    return [];
  },
});
const allKeys = {
  openai_api_key: "k2",
  google_api_key: "g",
  anthropic_api_key: "a",
  monthly_budget_usd: 1,
};
const dataSets: Record<string, Record<string, unknown>> = {
  empty: {},
  keys: llm(allKeys),
  keysPrevDown: {
    ...llm(allKeys),
    "GET service_health_checks": () => [
      { status: "down", detail: "x", checked_at: "2026-12-11T09:00:00Z" },
    ],
    "GET ai_usage_log": [{ cost_usd: 2 }],
  },
  keysPrevOk: {
    ...llm({
      google_api_key: "g",
      anthropic_api_key: "a",
      monthly_budget_usd: 10,
    }),
    "GET service_health_checks": () => [
      {
        status: "ok",
        detail: "y · canary",
        checked_at: "2026-12-10T09:00:00Z",
      },
    ],
    "GET ai_usage_log": [{ cost_usd: 9 }],
    "GET agent_mcp_connections": [
      {
        id: "m",
        name: "Cursor",
        url: "http://sb.test/functions/v1/cursor-mcp",
        tenant_id: "x",
        oauth_tokens: { bearer: "b" },
        state: "ready",
      },
    ],
  },
  delivery: {
    "GET tenant_heartbeat_settings": [{ tenant_id: "t1" }, { tenant_id: "t2" }],
  },
};
const envSets: Array<Record<string, string>> = [
  {},
  { OPENAI_API_KEY: "sk" },
  { RECALL_API_KEY: "rk" },
  {
    OPENAI_API_KEY: "sk",
    RECALL_API_KEY: "rk",
    RECALL_MONTHLY_HOURS_BUDGET: "1",
  },
];
const extSets: Record<string, Record<string, Answer>> = {
  ok: {},
  quota: {
    "api.openai.com": { s: 429, b: { error: "insufficient_quota" } },
    "generativelanguage.googleapis.com": { s: 429, b: "RESOURCE_EXHAUSTED" },
    "api.anthropic.com": { s: 400, b: "credit balance too low" },
  },
  err: {
    "api.openai.com": { s: 500, b: {} },
    "generativelanguage.googleapis.com": { s: 500, b: {} },
    "api.anthropic.com": { s: 503, b: {} },
  },
};

/** The 65 scenarios: env keys × data × provider answers, plus failure and delivery cases. */
export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  for (const [ei, env] of envSets.entries()) {
    for (const [dn, data] of Object.entries(dataSets)) {
      for (const [xn, ext] of Object.entries(extSets)) {
        out.push({ name: `env${ei} ${dn} ${xn}`, env, data, ext });
      }
    }
  }
  out.push({
    name: "db fail",
    env: {},
    data: {},
    fail: ["GET tenants", "POST service_health_checks"],
  });
  out.push({
    name: "down hosts",
    env: envSets[3],
    data: dataSets.keys,
    down: [
      "api.openai.com",
      "api.anthropic.com",
      "generativelanguage.googleapis.com",
    ],
  });
  out.push({
    name: "fns up",
    env: {},
    data: {},
    fn: { "claude-mcp": { s: 200, b: {} }, "cursor-mcp": { s: 503, b: {} } },
  });
  out.push({
    name: "claim ok",
    env: {},
    data: {
      ...dataSets.delivery,
      "POST rpc/claim_health_digest_delivery": true,
    },
    rpc: true,
  });
  out.push({ name: "options", env: {}, data: {}, options: true });
  return out;
}
