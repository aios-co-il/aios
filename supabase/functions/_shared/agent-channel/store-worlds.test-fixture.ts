// Stored rows of one store.ts characterization scenario, drawn in a fixed
// order from its seeded random source.

import { pick, type Rand } from "./direct-worlds.test-fixture.ts";

const SLUGS = [
  "cursor",
  "internal",
  "grok",
  "codex",
  "claude",
  "chatgpt",
  "smart",
  "custom",
];
const STATUSES = ["idle", "debating", "waiting", "error", null];

function route(r: Rand, i: number): Record<string, unknown> {
  const slug = pick(r, SLUGS);
  return {
    id: `r-${i}`,
    tenant_id: "t1",
    slug,
    label: slug,
    route_type: pick(r, ["cloud", "internal", "workspace", "parliament"]),
    provider: slug,
    config: {},
    active: r() < 0.8,
  };
}

function parliamentRoute(r: Rand): Record<string, unknown> {
  const config = pick(r, [
    null,
    "x",
    { seats: ["cursor", "grok"] },
    { seats: ["cursor", "codex"], rounds: 2 },
    { seats: [] },
    { rounds: 1 },
  ]);
  return {
    id: "r-parl",
    tenant_id: "t1",
    slug: "parliament",
    label: "Parliament",
    route_type: "parliament",
    provider: "parliament",
    config,
    active: r() < 0.7,
  };
}

export function sessionRow(r: Rand): Record<string, unknown> {
  return {
    id: "sess-1",
    tenant_id: "t1",
    conversation_id: "c1",
    provider: pick(r, ["cursor", "grok", "codex"]),
    status: pick(r, ["running", "waiting", "completed"]),
    external_session_id: pick(r, [null, "bc-1"]),
    external_run_id: pick(r, [null, "run-9"]),
    external_url: pick(r, [null, "https://cursor.com/agents/bc-1"]),
    conversation_key: pick(r, [null, "key-1"]),
    parliament_run_id: pick(r, [null, "pr-1"]),
    parliament_round: pick(r, [null, 1, 2]),
    metadata: pick(r, [null, {}, { reused: true, a: 1 }]),
  };
}

/** Rows each table answers with; a missing key answers no rows. */
export function storeRows(r: Rand): Record<string, unknown> {
  const rows: Record<string, unknown> = {};
  if (r() < 0.3) {
    rows["GET user_roles"] = [{ role: "super_admin" }];
  }
  if (r() < 0.5) {
    rows["GET tenant_users"] = [{ user_id: "u1" }];
  }
  if (r() < 0.8) {
    const n = Math.floor(r() * 5);
    const routes = Array.from({ length: n }, (_, i) => route(r, i));
    if (r() < 0.5) {
      routes.push(parliamentRoute(r));
    }
    rows["GET agent_brain_routes"] = routes;
  }
  if (r() < 0.6) {
    rows["GET ai_conversations"] = [
      {
        id: "c1",
        status: pick(r, STATUSES),
        tenant_id: pick(r, ["t1", "t1", "t2"]),
        messages: pick(r, [null, [], [{ role: "user", content: "hi" }]]),
      },
    ];
  }
  if (r() < 0.4) {
    rows["GET ai_conversation_messages"] = [
      {
        id: "m-old",
        content: "earlier",
        metadata: pick(r, [{}, { dispatch: { ok: true, kind: "cursor" } }]),
      },
    ];
  }
  if (r() < 0.5) {
    rows["GET agent_channel_sessions"] = [sessionRow(r)];
  }
  if (r() < 0.5) {
    rows["GET ai_agents"] = [
      { id: "agent-9", name: pick(r, ["Carmen", "כרמן"]), is_carmen: true },
    ];
  }
  return rows;
}

export function storeFailures(r: Rand): Array<string> {
  if (r() >= 0.25) {
    return [];
  }
  return [
    pick(r, [
      "POST agent_brain_routes",
      "PATCH agent_brain_routes",
      "GET agent_brain_routes",
      "POST ai_conversations",
      "PATCH ai_conversations",
      "POST ai_conversation_messages",
      "PATCH agent_channel_sessions",
      "POST agent_channel_sessions",
      "GET agent_channel_sessions",
      "GET ai_agents",
      "GET tenant_users",
    ]),
  ];
}
