/** Seeded worlds for the sync-tasks-to-calendar characterization: the caller, the token, tasks and Google's answers, as routes. */
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

function task(r: () => number, n: number) {
  return {
    id: `t${n}`,
    title: pick(r, ["Call Acme", "פגישת היכרות", ""]),
    due_date: pick(r, ["2026-12-14", "2026-03-27", "2026-13-40"]),
    due_time: pick(r, ["09:30:00", "23:45:00", "00:00:00"]),
    duration_minutes: pick(r, [null, 0, 15, 90]),
    google_calendar_event_id: pick(r, [null, null, `ev${n}`]),
  };
}

function google(r: () => number, n: number): unknown {
  return pick(r, [
    { id: `new${n}` },
    { id: `new${n}` },
    {},
    new Status(404, { error: { message: "Not Found" } }),
    new Status(403, { error: { message: "Rate Limit" } }),
    new Status(500, {}),
    new Response("<html>", { status: 502 }),
    new Response("not json", { status: 200 }),
  ]);
}

/** One seeded world: the request's auth header and the routes that answer every request. */
export function scenario(seed: number): {
  authorization: string | null;
  env: { clientId: boolean };
  routes: Array<Route>;
} {
  const r = rng(seed * 7919 + 1);
  const tasks = Array.from({ length: pick(r, [0, 1, 2, 3]) }, (_, i) =>
    task(r, i),
  );
  const answers = Array.from({ length: 12 }, (_, i) => google(r, i));
  const expires = pick(r, [
    "2026-12-12T12:00:00Z",
    "2026-12-12T09:00:00Z",
    "2026-12-12T10:00:00Z",
    "bad",
  ]);
  const token = pick(r, [
    [
      {
        user_id: "U1",
        access_token: "at",
        refresh_token: "rt",
        expires_at: expires,
      },
    ],
    [
      {
        user_id: "U1",
        access_token: "at",
        refresh_token: "rt",
        expires_at: expires,
      },
    ],
    [],
  ]);
  const refresh = pick(r, [
    { access_token: "fresh", expires_in: 3600 },
    { access_token: "fresh", expires_in: 60 },
    {},
    new Status(400, { error: "invalid_grant" }),
  ]);
  return {
    authorization: pick(r, ["Bearer user-jwt", "Bearer user-jwt", null]),
    env: { clientId: r() < 0.85 },
    routes: [
      external(
        "/auth/v1/user",
        r() < 0.9
          ? { id: "U1", aud: "authenticated", role: "authenticated" }
          : new Status(401, { msg: "bad jwt" }),
      ),
      rest("GET", "calendar_tokens", token),
      rest(
        "PATCH",
        "calendar_tokens",
        pick(r, [[], [], new Status(400, { message: "save failed" })]),
      ),
      external("oauth2.googleapis.com/token", refresh),
      rest(
        "GET",
        "profiles",
        pick(r, [
          [{ campaigner_id: "K1" }],
          [{ campaigner_id: "K1" }],
          [{ campaigner_id: null }],
          [],
        ]),
      ),
      rest(
        "GET",
        "tasks",
        pick(r, [
          tasks,
          tasks,
          tasks,
          new Status(500, { message: "tasks down" }),
        ]),
      ),
      rest(
        "PATCH",
        "tasks",
        pick(r, [[], new Status(400, { message: "update failed" })]),
      ),
      (c: Call) =>
        c.url.includes("googleapis.com/calendar/v3")
          ? (answers.shift() ?? { id: "late" })
          : undefined,
    ],
  };
}
