/** Seeded worlds for the add-calendar-event and update-calendar-event characterization tests: caller, body, token, refresh and Google answers. */
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

/** Which function the world drives. */
export type EventKind = "add" | "update";

/** The usual value most of the time, else one of the odd ones. */
function mostly<T>(r: () => number, usual: T, odd: ReadonlyArray<T>): T {
  return r() < 0.75 ? usual : pick(r, odd);
}

function requestBody(r: () => number, kind: EventKind) {
  const body: Record<string, unknown> = {
    summary: mostly(r, "Acme sync", ["", undefined]),
    description: pick(r, ["agenda", undefined, ""]),
    start: mostly(r, "2026-12-14T09:00:00+02:00", [undefined, "bad"]),
    end: pick(r, ["2026-12-14T10:30:00+02:00", undefined]),
  };
  if (kind === "add") {
    body.attendees = pick(r, [
      ["a@x.co", "b@x.co"],
      ["a@x.co"],
      [],
      "a@x.co",
      undefined,
    ]);
    body.target_user_id = pick(r, [undefined, undefined, "u1", "u2"]);
  } else {
    body.eventId = mostly(r, "ev1", [undefined, "ev/2"]);
  }
  return body;
}

/** The seeded scenario for one run. */
export function world(seed: number, kind: EventKind) {
  const r = rng(seed * 104_729 + (kind === "add" ? 3 : 5));
  const signedIn = r() < 0.85;
  const auth = mostly(r, "Bearer user-token", [null]);
  const body = requestBody(r, kind);
  const rawBody = r() < 0.06 ? "not json" : JSON.stringify(body);
  const access = mostly<unknown>(r, true, [false, new Status(500, {})]);
  const tokens = mostly(
    r,
    [
      {
        user_id: "u1",
        access_token: "at-1",
        refresh_token: pick(r, ["rt-1", null]),
        expires_at: pick(r, ["2026-12-12T12:00:00Z", "2026-12-12T10:00:00Z"]),
      },
    ],
    [[]],
  );
  const saveFails = r() < 0.2;
  const refreshed = mostly<unknown>(
    r,
    { access_token: "fresh", expires_in: 3600 },
    [{ error: "invalid_grant" }, new Status(400, { error: "bad" })],
  );
  const existing = mostly<unknown>(
    r,
    { id: "ev1", summary: pick(r, ["Old", undefined]), description: "d" },
    [new Status(404, { error: { message: "Not Found" } }), new Status(410, {})],
  );
  const written = mostly<unknown>(
    r,
    { id: "ev1", htmlLink: "https://calendar.google.com/e/ev1" },
    [new Status(403, { error: { message: "Forbidden" } }), new Status(500, {})],
  );
  const routes: Array<Route> = [
    (call) => {
      if (!call.url.includes("/auth/v1/user")) {
        return undefined;
      }
      return signedIn
        ? { id: "u1", aud: "authenticated", email: "u1@x.co" }
        : new Status(401, { msg: "bad jwt" });
    },
    rest("POST", "rpc/user_has_calendar_access", access),
    rest("GET", "calendar_tokens", tokens),
    rest("PATCH", "calendar_tokens", () =>
      saveFails ? new Status(500, { message: "write failed" }) : [],
    ),
    external("oauth2.googleapis.com/token", refreshed),
    (call) =>
      call.method === "GET" && call.url.includes("/events/")
        ? existing
        : undefined,
    external("googleapis.com/calendar/v3/calendars/primary/events", written),
  ];
  const unsetGoogle = r() < 0.15;
  const method = mostly(r, "POST", ["POST", "OPTIONS"]);
  return { method, auth, rawBody, routes, unsetGoogle };
}
