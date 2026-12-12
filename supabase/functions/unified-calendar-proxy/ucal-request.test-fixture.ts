/**
 * The requests the app sends to unified-calendar-proxy in its
 * characterization test: every action and its fields, missing and wrong
 * ones, callers with and without a session, and unreadable bodies.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
export const TENANT = "11111111-1111-4111-8111-111111111111";
type Body = Record<string, unknown>;

const ACTIONS = [
  "list_events",
  "list_events",
  "create_event",
  "create_event",
  "update_event",
  "update_event",
  "delete_event",
  "check_connection",
  "nope",
  undefined,
];
const TIMES = ["2026-11-25T09:00:00Z", "2026-11-25T09:00:00+02:00", "x", ""];

/** A field that is sometimes left out. */
function maybe<T>(rnd: () => number, b: Body, key: string, values: Array<T>) {
  if (rnd() < 0.7) {
    b[key] = pick(rnd, values);
  }
}

/** The action's fields, as the app sends them, with gaps. */
function body(rnd: () => number): Body {
  const b: Body = { action: pick(rnd, ACTIONS) };
  if (rnd() < 0.95) {
    b.tenant_id = pick(rnd, [
      TENANT,
      TENANT,
      TENANT,
      TENANT,
      "other-tenant",
      "",
    ]);
  }
  if (rnd() < 0.35) {
    b.connection_id = pick(rnd, ["conn-explicit", "conn-0", "conn-1", ""]);
  }
  maybe(rnd, b, "timeMin", TIMES);
  maybe(rnd, b, "timeMax", TIMES);
  if (rnd() < 0.85) {
    b.summary = pick(rnd, ["Meeting", "Meeting", "", undefined]);
  }
  maybe(rnd, b, "description", ["Agenda", ""]);
  if (rnd() < 0.85) {
    b.start = pick(rnd, TIMES);
  }
  maybe(rnd, b, "end", TIMES);
  maybe(rnd, b, "attendees", [
    ["a@x.test", "b@x.test"],
    ["a@x.test"],
    [],
    "a@x.test",
  ]);
  if (rnd() < 0.85) {
    b.eventId = pick(rnd, ["evt-1", "evt-1", ""]);
  }
  maybe(rnd, b, "target_user_id", ["user-2"]);
  return b;
}

/** The request: a session or not, and a JSON body or an unreadable one. */
export function request(rnd: () => number): Request {
  const url = `${SUPABASE_URL}/functions/v1/unified-calendar-proxy`;
  if (rnd() < 0.05) {
    return new Request(url, { method: "OPTIONS" });
  }
  const headers: Record<string, string> = {};
  const auth = pick(rnd, [
    "Bearer good",
    "Bearer good",
    "Bearer good",
    "Bearer good",
    "Bearer good",
    "good",
    "Bearer bad",
    null,
  ]);
  if (auth) {
    headers.Authorization = auth;
  }
  const text = rnd() < 0.05 ? "{not json" : JSON.stringify(body(rnd));
  return new Request(url, { method: "POST", headers, body: text });
}
