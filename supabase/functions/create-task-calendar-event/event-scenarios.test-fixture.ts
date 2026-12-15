// Seeded calls and worlds for the create-task-calendar-event characterization
// test: callers, task rows, profiles, owners, calendar tokens and Google answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const NOW = Date.parse("2026-12-12T10:00:00Z");

export type Scenario = { request: Request; routes: Array<Route> };

/** One seeded call of the function and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 7727 + 3);
  const method = r() < 0.05 ? "OPTIONS" : "POST";
  const auth =
    r() < 0.88
      ? "Bearer service-key"
      : pick(r, ["Bearer anon-key", "service-key", ""]);
  const body =
    r() < 0.9
      ? JSON.stringify({ task_id: "task-" + seed })
      : pick(r, [JSON.stringify({}), "{not json"]);
  const request = new Request("http://fn.test/create-task-calendar-event", {
    method,
    headers: auth ? { Authorization: auth } : {},
    body: method === "POST" ? body : undefined,
  });
  return { request, routes: world(r, seed) };
}

function world(r: () => number, seed: number): Array<Route> {
  return [
    rest("GET", "tasks", r() < 0.1 ? [] : [task(r, seed)]),
    rest(
      "GET",
      "profiles",
      pick(r, [[], [{ id: "user-p" }], [{ id: "user-p" }]]),
    ),
    rest(
      "GET",
      "user_roles",
      pick(r, [
        [],
        [{ user_id: "user-o" }],
        new Status(406, { message: "many" }),
      ]),
    ),
    rest("GET", "calendar_tokens", r() < 0.1 ? [] : [token(r)]),
    external(
      "oauth2.googleapis.com",
      pick(r, [
        { access_token: "fresh", expires_in: pick(r, [undefined, 120]) },
        { error: "invalid_grant" },
        new Status(400, { error: "invalid_grant" }),
      ]),
    ),
    external(
      "googleapis.com/calendar",
      pick(r, [
        { id: "ev-" + seed, htmlLink: "https://cal.test/" + seed },
        { id: "ev-" + seed },
        new Status(403, { error: { message: "forbidden" } }),
        new Status(500, {}),
      ]),
    ),
  ];
}

function task(r: () => number, seed: number): Record<string, unknown> {
  return {
    id: "task-" + seed,
    title: pick(r, ["פגישה", "Call Acme"]),
    notes: pick(r, [null, "", "הערה"]),
    due_date: r() < 0.07 ? null : pick(r, ["2026-12-14", "2026-12-31"]),
    due_time: r() < 0.07 ? null : pick(r, ["09:30:00", "23:45:00"]),
    duration_minutes: pick(r, [null, 0, 45, 90]),
    campaigner_id: pick(r, [null, "camp-1"]),
    client_id: pick(r, [null, "client-1"]),
    google_calendar_event_id: r() < 0.08 ? "ev-old" : null,
  };
}

function token(r: () => number): Record<string, unknown> {
  return {
    user_id: "u",
    access_token: "stored",
    refresh_token: "refresh",
    expires_at: pick(r, [
      "2026-12-12T09:00:00Z",
      "2026-12-12T10:00:00Z",
      "2026-12-12T11:00:00Z",
    ]),
  };
}
