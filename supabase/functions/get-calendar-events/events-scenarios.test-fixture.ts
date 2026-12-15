// Seeded calls and worlds for the get-calendar-events characterization test:
// callers, shared-calendar access, stored tokens, refresh answers, calendar
// lists and each calendar's events.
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
const OTHER = "44444444-4444-4444-8444-444444444444";

export type Scenario = { request: Request; routes: Array<Route> };

/** One seeded call of the function and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 6007 + 13);
  const method = r() < 0.05 ? "OPTIONS" : "POST";
  const body = {
    timeMin: "2026-12-01T00:00:00Z",
    timeMax: pick(r, ["2026-12-31T00:00:00Z", "2027-01-31T00:00:00Z"]),
    target_user_id: pick(r, [undefined, undefined, USER, OTHER]),
  };
  const request = new Request("http://fn.test/get-calendar-events", {
    method,
    headers: r() < 0.93 ? { Authorization: "Bearer user-jwt" } : {},
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
  return { request, routes: world(r, seed) };
}

function world(r: () => number, seed: number): Array<Route> {
  const calendars = pick(r, [
    [],
    [cal("primary", 1)],
    [cal("primary", 1), cal("team@x", 2), cal("h#x", 3)],
    [cal("team@x", 2), cal("primary", 1)],
  ]);
  return [
    external(
      "/auth/v1/user",
      r() < 0.92 ? { id: USER } : new Status(401, { msg: "bad jwt" }),
    ),
    rest(
      "POST",
      "rpc/user_has_calendar_access",
      pick(r, [true, true, false, new Status(500, { message: "rpc down" })]),
    ),
    rest("GET", "calendar_tokens", r() < 0.1 ? [] : [token(r)]),
    rest(
      "DELETE",
      "calendar_tokens",
      r() < 0.2 ? new Status(500, { message: "nope" }) : [],
    ),
    external(
      "oauth2.googleapis.com",
      pick(r, [
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { access_token: "fresh", expires_in: 3600 },
        { error: "invalid_grant" },
        { error: "x", error_description: "Token is Invalid" },
        { error: "temporarily_unavailable" },
        new Status(500, {}),
      ]),
    ),
    external(
      "calendarList",
      r() < 0.15
        ? new Status(403, pick(r, [{ error: { message: "no scope" } }, {}]))
        : { items: calendars },
    ),
    (call: Call) =>
      call.url.includes("/events")
        ? pick(r, [
            { items: events(r, seed) },
            { items: events(r, seed) },
            {},
            new Status(404, {}),
          ])
        : undefined,
  ];
}

function cal(id: string, n: number): Record<string, unknown> {
  return {
    id,
    summary: "Calendar " + n,
    backgroundColor: n === 2 ? undefined : "#00" + n,
    foregroundColor: "#ff" + n,
    primary: n === 1 ? true : undefined,
  };
}

function events(r: () => number, seed: number): Array<Record<string, unknown>> {
  const count = Math.floor(r() * 4);
  return Array.from({ length: count }, (_, i) => ({
    id: `ev-${seed}-${i}-${Math.floor(r() * 1000)}`,
    start: pick(r, [
      { dateTime: "2026-12-03T09:00:00+02:00" },
      { dateTime: "2026-12-03T07:30:00Z" },
      { date: "2026-12-02" },
      { date: "2026-12-05" },
    ]),
  }));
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
      "2026-12-12T11:00:00Z",
      "2026-12-12T11:00:00Z",
    ]),
  };
}
