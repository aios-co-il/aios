// Seeded scenarios for start-sync-job's characterization test: the request
// (auth header, body) and the answers of auth, the job/lead reads and writes
// and the run-sync-job call.
import {
  counted,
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

const TENANTS = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
  "",
  null,
];
const BODIES = [
  () => "not json",
  () => "{}",
  (r: () => number) =>
    JSON.stringify({
      tenantId: pick(r, TENANTS),
      ...(r() < 0.5 ? { tagId: pick(r, [1, 0, "7", null]) } : {}),
      ...(r() < 0.5 ? { resetFirst: pick(r, [true, false, 1, ""]) } : {}),
    }),
];

function authRoute(answer: unknown): Route {
  return (call: Call) =>
    new URL(call.url).pathname === "/auth/v1/user" ? answer : undefined;
}

function runRoute(r: () => number): Route {
  const outcome = pick(r, ["ok", "fail", "throw"]);
  return (call: Call) => {
    if (!call.url.includes("/functions/v1/run-sync-job")) {
      return undefined;
    }
    if (outcome === "throw") {
      throw new TypeError("connection refused");
    }
    return outcome === "ok" ? { ok: true } : new Status(500, { error: "x" });
  };
}

/** The tenant id a tenant_users read filters on. */
function tenantOf(call: Call): string | null {
  return new URL(call.url).searchParams.get("tenant_id")?.slice(3) ?? null;
}

/** Scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed);
  const headers: Record<string, string> = {};
  if (r() < 0.9) {
    headers.Authorization = "Bearer user-token";
  }
  const user =
    r() < 0.85
      ? { id: "user-1", aud: "authenticated", role: "authenticated" }
      : new Status(401, { msg: "bad jwt" });
  const existing = pick(r, [
    [],
    [],
    [{ id: "job-0", status: "running" }],
    new Status(500, { message: "db" }),
  ]);
  const total = pick(r, [0, 3, 120, -1]);
  const insert =
    r() < 0.85
      ? (call: Call) => [{ id: "job-9", ...(call.body as Array<object>)[0] }]
      : new Status(400, { message: "insert failed", code: "23505" });
  const routes: Array<Route> = [
    authRoute(user),
    rest("GET", "sync_jobs", existing),
    rest("PATCH", "leads", []),
    rest("HEAD", "leads", total < 0 ? new Status(500, {}) : counted(total)()),
    rest("POST", "sync_jobs", insert),
    runRoute(r),
  ];
  const body = pick(r, BODIES)(r);
  // Membership answers, read once the caller is checked against the tenant.
  const member = r() < 0.8;
  routes.push(
    rest("GET", "tenant_users", (call: Call) =>
      member ? [{ tenant_id: tenantOf(call), user_id: "user-1" }] : [],
    ),
    rest("POST", "rpc/is_super_admin", r() < 0.1),
  );
  return {
    request: new Request("http://fn.test/start-sync-job", {
      method: r() < 0.05 ? "OPTIONS" : "POST",
      headers,
      body: r() < 0.05 ? null : body,
    }),
    routes,
  };
}
