// Seeded requests for the google-calendar-auth characterization test: method,
// callback query, caller, body, origin and stored token, plus the answers of
// the auth and calendar_tokens calls.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const USER_ID = "11111111-1111-4111-8111-111111111111";

/** Signed states the test makes once: this user, another user, expired. */
export type States = Array<string>;

const ACTIONS = [
  "init",
  "init",
  "status",
  "status",
  "disconnect",
  "complete",
  "nope",
  undefined,
] as const;
const ORIGINS = [
  "https://app.aios.co.il",
  "https://evil.test",
  "http://localhost:8080",
  null,
] as const;
const CALLBACK_QUERIES = [
  "",
  "&error=access_denied",
  "&code=c1&state=garbage",
  "&code=c1",
  "&state=x.y",
] as const;
const TOKENS = [
  [],
  [
    {
      refresh_token: "r1",
      google_email: "a@b.co",
      needs_reconnect: false,
      user_id: USER_ID,
    },
  ],
  [{ refresh_token: "r1", google_email: "a@b.co", needs_reconnect: true }],
  [{ refresh_token: "r1", google_email: null, needs_reconnect: false }],
  [{ refresh_token: null, google_email: "a@b.co", needs_reconnect: false }],
  [{ google_email: "" }],
] as const;

export type World = {
  request: Request;
  clientId: boolean;
  routes: Array<Route>;
};

function body(rnd: () => number, states: States): string | undefined {
  if (rnd() < 0.05) {
    return "not json";
  }
  const action = pick(rnd, ACTIONS);
  const out: Record<string, unknown> = action ? { action } : {};
  if (action === "complete" && rnd() < 0.7) {
    out.code = "code-1";
    out.state = pick(rnd, ["garbage", "a.b", "", ...states, states[0]]);
  }
  return JSON.stringify(out);
}

function request(rnd: () => number, seed: number, states: States): Request {
  const method =
    seed % 17 === 0
      ? "OPTIONS"
      : pick(rnd, ["POST", "POST", "POST", "DELETE", "GET"]);
  const callback = rnd() < 0.12;
  const url = callback
    ? `https://fn.test/google-calendar-auth?action=callback${pick(rnd, [...CALLBACK_QUERIES, ...states.map((s) => `&code=c1&state=${s}`)])}`
    : "https://fn.test/google-calendar-auth";
  const headers = new Headers({ "Content-Type": "application/json" });
  const auth = rnd();
  if (auth < 0.85) {
    headers.set(
      auth < 0.4 ? "authorization" : "Authorization",
      "Bearer session",
    );
  }
  const origin = pick(rnd, ORIGINS);
  if (origin) {
    headers.set("origin", origin);
  }
  const withBody = method === "POST" || method === "DELETE";
  return new Request(url, {
    method,
    headers,
    body: withBody ? body(rnd, states) : undefined,
  });
}

export function world(seed: number, states: States): World {
  const rnd = rng(seed * 7919 + 1);
  const req = request(rnd, seed, states);
  const userAnswer =
    rnd() < 0.08
      ? new Status(401, { msg: "bad jwt" })
      : { id: USER_ID, aud: "authenticated" };
  const tokens = pick(rnd, TOKENS);
  const readFails = rnd() < 0.06;
  const deleteFails = rnd() < 0.1;
  return {
    request: req,
    clientId: rnd() > 0.08,
    routes: [
      (call) => (call.url.includes("/auth/v1/user") ? userAnswer : undefined),
      rest(
        "GET",
        "calendar_tokens",
        readFails
          ? new Status(500, { message: "read failed", code: "XX000" })
          : tokens,
      ),
      rest(
        "DELETE",
        "calendar_tokens",
        deleteFails
          ? new Status(400, { message: "delete failed", code: "23503" })
          : [],
      ),
    ],
  };
}
