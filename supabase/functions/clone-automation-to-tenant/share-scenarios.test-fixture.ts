// Seeded scenarios for clone-automation-to-tenant's characterization test:
// the caller, the body, the source automation, the caller's roles and
// memberships, and how each share upsert ends.
import {
  rest,
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export type Scenario = { request: Request; routes: Array<Route> };

function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const TENANTS = ["src", "t-1", "t-2", "t-3"];
const ROLES = [
  "super_admin",
  "owner",
  "team_manager",
  "agency_owner",
  "member",
];

function roles(r: () => number): Array<Record<string, unknown>> {
  const own = r() < 0.6 ? [{ role: pick(r, ROLES), tenant_id: "src" }] : [];
  return own.concat(
    Array.from({ length: Math.floor(r() * 3) }, () => ({
      role: pick(r, ROLES),
      tenant_id: pick(r, TENANTS),
    })),
  );
}

function body(r: () => number): string {
  const targets = Array.from({ length: 1 + Math.floor(r() * 3) }, () =>
    pick(r, TENANTS),
  );
  if (r() < 0.75) {
    return JSON.stringify({ automation_id: "a-1", target_tenant_ids: targets });
  }
  return pick(r, [
    () => "not json",
    () => "{}",
    () => JSON.stringify({ automation_id: "a-1", target_tenant_ids: [] }),
    () => JSON.stringify({ automation_id: "a-1" }),
    () => JSON.stringify({ automation_id: "a-1", target_tenant_ids: "t-1" }),
    () => JSON.stringify({ automation_id: "a-1", target_tenant_ids: targets }),
    () => JSON.stringify({ automation_id: "a-1", target_tenant_ids: targets }),
    () => JSON.stringify({ target_tenant_ids: targets }),
  ])();
}

function upsert(r: () => number): (call: Call) => unknown {
  const kind = pick(r, ["ok", "ok", "ok", "error", "throw"]);
  return () => {
    if (kind === "throw") {
      throw new TypeError("connection reset");
    }
    return kind === "ok"
      ? []
      : new Status(409, { message: "duplicate key", code: "23505" });
  };
}

/** Scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed);
  const user =
    r() < 0.85
      ? { id: "user-1", aud: "authenticated" }
      : new Status(401, { msg: "bad jwt" });
  const source = pick(r, [
    [{ id: "a-1", tenant_id: "src", name: "Lead alert" }],
    [{ id: "a-1", tenant_id: "src", name: "Lead alert" }],
    [],
    new Status(500, { message: "db" }),
  ]);
  const memberships = TENANTS.filter(() => r() < 0.5).map((t) => ({
    tenant_id: t,
  }));
  const routes: Array<Route> = [
    (call: Call) =>
      new URL(call.url).pathname === "/auth/v1/user" ? user : undefined,
    rest("GET", "automations", source),
    // A single object instead of rows makes the role check throw.
    rest("GET", "user_roles", r() < 0.05 ? { role: "owner" } : roles(r)),
    rest("GET", "tenant_users", (call: Call) =>
      call.url.includes("user_id=eq.user-1") ? memberships : [],
    ),
    rest("POST", "automation_shared_tenants", upsert(r)),
  ];
  const auth = pick(r, [
    null,
    "Bearer user-token",
    "Bearer user-token",
    "Bearer user-token",
    "Bearer user-token",
    "Bearer user-token",
    "Bearer user-token",
    "user-token",
  ]);
  return {
    request: new Request("http://fn.test/clone-automation-to-tenant", {
      method: r() < 0.04 ? "OPTIONS" : "POST",
      headers: auth ? { authorization: auth } : {},
      body: body(r),
    }),
    routes,
  };
}
