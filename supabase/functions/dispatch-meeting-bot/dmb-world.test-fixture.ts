// Seeded worlds for the dispatch-meeting-bot characterization test: the
// signed-in user, the active tenant, agencies, campaigners, the session
// insert, Recall's answer and the credit-alert log.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { request } from "./dmb-request.test-fixture.ts";

export const NOW = Date.parse("2026-12-10T10:00:00Z");

export type Scenario = {
  request: Request;
  routes: Array<Route>;
  env: Record<string, string | undefined>;
};

/** One seeded call and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 6007 + 17);
  const req = request(r, seed);
  const env = {
    RECALL_API_KEY: r() < 0.93 ? "recall-key" : undefined,
    APP_URL: pick(r, [undefined, "https://app.test", "ftp://bad"]),
    RECALL_ZOOM_BOT_EMAIL: pick(r, [undefined, "bot@test"]),
  };
  return { request: req, routes: world(r, seed), env };
}

function world(r: () => number, seed: number): Array<Route> {
  const own = (call: Call) => call.url.includes("tenant_id=eq.tenant-a");
  return [
    (call: Call) =>
      call.url.includes("/auth/v1/user")
        ? pick(r, [
            { id: "user-u", aud: "authenticated" },
            { id: "user-u", aud: "authenticated" },
            new Status(401, { message: "bad jwt" }),
          ])
        : undefined,
    rest(
      "GET",
      "user_active_tenant",
      pick(r, [[], [{ tenant_id: "tenant-a" }]]),
    ),
    rest("GET", "tenant_users", (call: Call) =>
      own(call) && r() < 0.85
        ? [{ tenant_id: "tenant-a", user_id: "user-u" }]
        : [],
    ),
    rest("GET", "clients", (call: Call) => (own(call) ? [{ id: "c" }] : [])),
    rest("GET", "leads", (call: Call) =>
      own(call) && r() < 0.8 ? [{ id: "l" }] : [],
    ),
    rest("GET", "agencies", (call: Call) =>
      call.url.includes("id=eq.agency-own") || !call.url.includes("id=eq.")
        ? own(call) && r() < 0.9
          ? [{ id: "agency-own" }]
          : []
        : [],
    ),
    rest("GET", "campaigners", (call: Call) =>
      own(call)
        ? pick(r, [[{ id: "camp-1" }, { id: "camp-2" }], [{ id: "camp-1" }]])
        : [],
    ),
    rest(
      "GET",
      "ai_agents",
      pick(r, [[], [{ id: "ag", name: "Lilo", is_active: true }]]),
    ),
    rest(
      "POST",
      "meeting_bot_sessions",
      pick(r, [
        [{ id: `session-${seed}` }],
        [{ id: `session-${seed}` }],
        [{ id: `session-${seed}` }],
        new Status(409, { message: "insert failed" }),
      ]),
    ),
    rest("PATCH", "meeting_bot_sessions", []),
    rest("GET", "integration_alerts_log", pick(r, [[], [{ id: "a" }]])),
    (call: Call) =>
      call.url.includes("recall.ai/api/v1/bot")
        ? pick(r, [
            { id: `bot-${seed}` },
            { id: `bot-${seed}` },
            new Status(402, { detail: "insufficient credit" }),
            new Status(500, { detail: "down" }),
          ])
        : undefined,
  ];
}
