// Seeded calls and worlds for the google-calendar-watch characterization test:
// callers (cron with a user id, signed-in users), stored tokens, refresh
// answers, Google's stop and watch answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const NOW = Date.parse("2026-12-12T10:00:00Z");
const USER = "33333333-3333-4333-8333-333333333333";

export type Scenario = { request: Request; routes: Array<Route> };

/** One seeded call of the function and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 4813 + 29);
  const method = r() < 0.05 ? "OPTIONS" : "POST";
  const body = pick(r, [
    "",
    "{bad",
    JSON.stringify({}),
    JSON.stringify({ user_id: "user-cron-" + (seed % 5) }),
    JSON.stringify({ user_id: "user-cron-" + (seed % 5) }),
  ]);
  const auth = pick(r, [
    "Bearer service-key",
    "Bearer user-jwt",
    "Bearer user-jwt",
    "xx service-key yy",
    "",
  ]);
  const request = new Request("http://fn.test/google-calendar-watch", {
    method,
    headers: auth ? { Authorization: auth } : {},
    body: method === "POST" && body ? body : undefined,
  });
  return { request, routes: world(r, seed) };
}

function world(r: () => number, seed: number): Array<Route> {
  return [
    external(
      "/auth/v1/user",
      r() < 0.85 ? { id: USER } : new Status(401, { msg: "bad jwt" }),
    ),
    rest("GET", "calendar_tokens", r() < 0.12 ? [] : [token(r)]),
    external(
      "oauth2.googleapis.com",
      pick(r, [
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { error: "invalid_grant" },
        { error: "temporarily_unavailable" },
      ]),
    ),
    external("channels/stop", r() < 0.2 ? new Status(404, {}) : {}),
    (call: Call) =>
      call.url.includes("events/watch")
        ? pick(r, [
            {
              id: call.body && (call.body as { id: string }).id,
              resourceId: "res-" + seed,
              expiration: String(1765900000000 + seed),
            },
            { resourceId: "res-" + seed },
            {
              id: "google-id",
              resourceId: "res-" + seed,
              expiration: "1765900000000",
            },
            new Status(400, { error: { message: "push not allowed" } }),
            new Status(401, { error: "x".repeat(400) }),
          ])
        : undefined,
    external(
      "/functions/v1/google-calendar-sync",
      pick(r, [{}, new Status(500, {})]),
    ),
  ];
}

function token(r: () => number): Record<string, unknown> {
  const watching = r() < 0.6;
  return {
    user_id: "token-user",
    access_token: "stored",
    refresh_token: "refresh",
    expires_at: pick(r, [
      "2026-12-12T09:00:00Z",
      "2026-12-12T10:00:30Z",
      "2026-12-12T11:00:00Z",
      "2026-12-12T11:00:00Z",
    ]),
    next_sync_token: null,
    watch_channel_id: watching ? "old-channel" : null,
    watch_resource_id: watching && r() < 0.9 ? "old-res" : null,
  };
}
