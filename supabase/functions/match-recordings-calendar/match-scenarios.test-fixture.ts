/** Seeded worlds for the match-recordings-calendar characterization test: caller, body, recordings, calendar tokens and Google answers. */
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  events,
  mostly,
  NOW,
  recordings,
  SERVICE_JWT,
  token,
} from "./match-world.test-fixture.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

function requestBody(r: () => number): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (r() < 0.95) {
    body.tenant_id = r() < 0.9 ? "t1" : 5;
  }
  if (r() < 0.3) {
    body.user_id = pick(r, ["u9", 7]);
  }
  if (r() < 0.25) {
    body.from = mostly(r, "2026-12-01T00:00:00Z", ["nope", NOW]);
  }
  if (r() < 0.25) {
    body.to = mostly(r, "2026-12-12T00:00:00Z", ["2026-11-01"]);
  }
  if (r() < 0.6) {
    body.dry_run = pick(r, [false, false, true, "false"]);
  }
  if (r() < 0.3) {
    body.limit = pick(r, [0, 5, 500, "x"]);
  }
  return body;
}

/** The seeded scenario: request parts, env changes and network routes. */
export function scenario(seed: number) {
  const r = rng(seed * 7919 + 13);
  const caller = mostly(r, "user", ["service", "jwt", "none", "anon"]);
  const auth = {
    service: "Bearer service-key",
    jwt: `Bearer ${SERVICE_JWT}`,
    user: "Bearer user-token",
    none: null,
    anon: "Bearer anon-token",
  }[caller];
  const body = requestBody(r);
  const member = r() < 0.85;
  const rows =
    r() < 0.08 ? new Status(500, { message: "db down" }) : recordings(r);
  const users = ["u1", "u2", "u3"].slice(0, 1 + Math.floor(r() * 3));
  const tokens = users.map((u) => token(r, u));
  const refreshed = pick(r, [
    { access_token: "fresh", expires_in: 3600 },
    { error: "invalid_grant" },
    new Status(400, { error: "bad" }),
  ]);
  const calendars = mostly<unknown>(
    r,
    { items: [{ id: "primary", primary: true }, { id: "work" }] },
    [{ items: [] }, new Status(403, {})],
  );
  const primary = { items: events(r) };
  const work = { items: events(r) };
  const failing = mostly(r, "none", ["topic", "client"]);
  const routes: Array<Route> = [
    (call) => {
      if (!call.url.includes("/auth/v1/user")) {
        return undefined;
      }
      return caller === "user"
        ? { id: "u1", aud: "authenticated", email: "u1@x.co" }
        : new Status(401, { msg: "bad jwt" });
    },
    rest("GET", "tenant_users", (c: { url: string }) => {
      if (!c.url.includes("user_id=eq.")) {
        return users.map((u) => ({ user_id: u }));
      }
      return member ? [{ tenant_id: "t1" }] : [];
    }),
    rest("GET", "campaigners", pick(r, [[], [{ id: "cp1" }]])),
    rest("GET", "profiles", [{ id: "u4" }]),
    rest("GET", "calendar_tokens", tokens),
    rest("PATCH", "calendar_tokens", []),
    rest("GET", "clients", [
      { id: "c1", name: "Acme Ltd" },
      { id: "c2", name: "פגישת" },
    ]),
    rest("GET", "zoom_recordings", rows),
    rest("PATCH", "zoom_recordings", (c: { body: unknown }) => {
      const field = JSON.stringify(c.body).includes("client_id")
        ? "client"
        : "topic";
      return failing === field
        ? new Status(500, { message: "write failed" })
        : [];
    }),
    external("oauth2.googleapis.com/token", refreshed),
    external("/users/me/calendarList", calendars),
    external("/calendars/primary/events", primary),
    external("/events", work),
  ];
  const method = mostly(r, "POST", ["POST", "POST", "OPTIONS", "GET"]);
  const unsetGoogle = r() < 0.2;
  return { now: NOW, method, auth, body, routes, unsetGoogle };
}
