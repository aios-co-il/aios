// The stored parliament run, seat states and route config of one
// parliament.ts characterization scenario, drawn in a fixed order.

import { pick, type Rand } from "./direct-worlds.test-fixture.ts";

const PROVIDERS = ["cursor", "grok", "codex", "chatgpt", "claude"];
const ANSWERS = [
  "- ship it",
  "- wait for data\n- check budget",
  "x".repeat(1300),
];
const STATUSES = ["round1", "round1", "round2", "synthesizing", "done"];

function seat(r: Rand, provider: string): Record<string, unknown> {
  const s: Record<string, unknown> = { provider };
  if (r() < 0.6) {
    s.sessionId = `sess-${provider}`;
  }
  if (r() < 0.55) {
    s.round1 = pick(r, ANSWERS);
  }
  if (r() < 0.3) {
    s.round2 = pick(r, ANSWERS);
  }
  if (r() < 0.2) {
    s.failed = true;
    s.error = pick(r, ["timeout", "401 bad key", ""]);
  }
  return s;
}

/** A parliament state as agent_runs.context.parliament may hold it. */
export function parliamentState(r: Rand): Record<string, unknown> {
  const count = 1 + Math.floor(r() * 4);
  const seats: Record<string, unknown> = {};
  for (let i = 0; i < count; i++) {
    const p = pick(r, PROVIDERS);
    seats[p] = seat(r, p);
  }
  const status = pick(r, STATUSES);
  return {
    round: status === "round1" ? 1 : pick(r, [1, 2]),
    max_rounds: pick(r, [1, 2, 2]),
    seats,
    status,
    topic: r() < 0.8 ? pick(r, ["Should we raise the budget?", ""]) : undefined,
    tools: "read_only",
  };
}

/** The running parliament run row, or a broken or missing one. */
export function runRows(r: Rand): Record<string, unknown> {
  const roll = r();
  if (roll < 0.08) {
    return {};
  }
  const state = parliamentState(r);
  const context =
    roll < 0.14
      ? { conversation_id: "c1", parliament: { seats: {} } }
      : roll < 0.18
        ? null
        : {
            conversation_id: "c1",
            brain_route_id: "route-1",
            parliament: state,
          };
  return {
    "GET agent_runs": [
      {
        id: "run-1",
        tenant_id: "t-run",
        agent_id: "agent-1",
        user_id: r() < 0.7 ? "u1" : null,
        goal: "Parliament: budget",
        status: "running",
        context,
      },
    ],
  };
}

/** Rows rebuildCtx and the session sweep read. */
export function sideRows(r: Rand): Record<string, unknown> {
  const rows: Record<string, unknown> = {};
  if (r() < 0.7) {
    rows["GET ai_conversations"] = [
      { brain_route_id: r() < 0.8 ? "route-1" : null },
    ];
  }
  if (r() < 0.5) {
    rows["GET agent_brain_routes"] = [
      {
        id: "route-1",
        tenant_id: "t1",
        agent_id: "agent-1",
        slug: "parliament",
        label: "Parliament",
        route_type: "parliament",
        provider: "parliament",
        connection_id: null,
        config: routeConfig(r),
        active: true,
      },
    ];
  }
  if (r() < 0.5) {
    rows["GET agent_channel_sessions"] = [{ id: "s1" }, { id: "s2" }];
  }
  if (r() < 0.5) {
    rows["GET carmen_brain_home_tenants"] = [{ tenant_id: "t1" }];
  }
  return rows;
}

/** A parliament route config: seats (some invalid) and rounds. */
export function routeConfig(r: Rand): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  if (r() < 0.8) {
    const n = Math.floor(r() * 4);
    config.seats = Array.from({ length: n }, () =>
      pick(r, [...PROVIDERS, "foo"]),
    );
  }
  if (r() < 0.8) {
    config.rounds = pick(r, [1, 2, 3, "x", 0]);
  }
  return config;
}

export function parliamentFailures(r: Rand): Array<string> {
  if (r() >= 0.2) {
    return [];
  }
  return [
    pick(r, [
      "POST agent_runs",
      "PATCH agent_runs",
      "PATCH ai_conversations",
      "POST ai_conversation_messages",
      "POST agent_action_log",
      "PATCH agent_channel_sessions",
      "POST agent_channel_sessions",
    ]),
  ];
}
