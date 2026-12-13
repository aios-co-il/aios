// The network one make-api request meets: Supabase auth and the tenant's
// saved Make account, decided up front, and Make.com, which draws each answer
// from the seed in call order (success, a 403, IM306, a text error, a network
// failure), so every fallback and error branch is reached.
import {
  rest,
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { pick } from "../_shared/testing/seeded.ts";
import { blueprint } from "./blueprint-world.test-fixture.ts";

type Rnd = () => number;

const USER = "33333333-3333-4333-8333-333333333333";

/** Routes for auth, the tenant lookup and Make.com. */
export function makeRoutes(rnd: Rnd): Array<Route> {
  const signedIn = rnd() < 0.93;
  const member = rnd() < 0.7;
  const superAdmin = rnd() < 0.2;
  const settings = pick(rnd, [
    { api_token: "tok-saved", team_id: 9, region: "us1" },
    { api_token: "tok-saved", team_id: "9" },
    { api_token: "", team_id: "9" },
    null,
  ]);
  return [
    (call: Call) =>
      call.url.includes("/auth/v1/user")
        ? signedIn && call.method === "GET"
          ? { id: USER, aud: "authenticated", role: "authenticated" }
          : new Status(401, { msg: "invalid JWT" })
        : undefined,
    rest(
      "GET",
      "tenant_users",
      member ? [{ tenant_id: "t", user_id: USER }] : [],
    ),
    rest("POST", "rpc/is_super_admin", superAdmin),
    rest("GET", "tenant_integrations", settings ? [{ settings }] : []),
    (call: Call) =>
      call.url.includes("make.com") ? make(rnd, call) : undefined,
  ];
}

/** Make.com's answer to one call. */
function make(rnd: Rnd, call: Call): unknown {
  const roll = rnd();
  if (roll < 0.08) {
    return new Status(403, { code: "SC403", message: "Forbidden scope" });
  }
  if (roll < 0.11) {
    return new Status(400, { code: "IM306", message: "Already running" });
  }
  if (roll < 0.14) {
    return new Response("upstream broke", { status: 502 });
  }
  if (roll < 0.16) {
    return new Status(422, { detail: "Bad blueprint" });
  }
  if (roll < 0.17) {
    throw new TypeError("network down");
  }
  if (roll < 0.19) {
    return new Status(403, { message: "Team not in scope" });
  }
  if (roll < 0.2) {
    return new Response("error IM306 while starting", { status: 409 });
  }
  return success(rnd, call);
}

/** A successful Make.com body for the endpoint called. */
function success(rnd: Rnd, call: Call): unknown {
  const path = new URL(call.url).pathname;
  if (path.endsWith("/listCustomers")) {
    return pick(rnd, [
      [
        { value: 111, label: "Shop", manager: false },
        { id: "222", name: "MCC", isManager: true },
        { customerId: "333", descriptiveName: "Leads" },
        { label: "no id" },
      ],
      { not: "an array" },
    ]);
  }
  if (path.endsWith("/blueprint")) {
    return blueprint(rnd);
  }
  if (path.endsWith("/connections")) {
    return pick(rnd, [
      {
        connections: [
          { id: 1, accountName: "Google-Ads main" },
          { id: 2, typeName: "slack" },
          { id: 3, name: "AdWords legacy" },
          { id: 4 },
        ],
      },
      [{ id: 5, typeName: "google ads" }],
      { connections: [] },
    ]);
  }
  if (path.endsWith("/scenarios") && call.method === "POST") {
    return pick(rnd, [{ scenario: { id: 7001 } }, { id: 7002 }, {}]);
  }
  if (path.endsWith("/scenarios")) {
    return { scenarios: [{ id: 501, name: "Sync" }], pg: { limit: 10 } };
  }
  if (path.endsWith("/run")) {
    return pick(rnd, [{ executionId: "ex1" }, { execution: { id: "ex2" } }]);
  }
  if (path.endsWith("/users/me")) {
    return { authUser: { id: 1, email: "owner@make.test" } };
  }
  return { ok: true, path };
}
