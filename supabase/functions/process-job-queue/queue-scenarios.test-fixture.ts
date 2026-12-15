// Seeded scenarios for process-job-queue's characterization test: the caller,
// the body, the jobs claim_next_job hands out and what each job's target
// function, circuit breaker and RPCs answer.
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

const TYPES = [
  "automation",
  "integration_manychat",
  "integration_greenapi",
  "integration_facebook",
  "integration_other",
  "heavy_import",
  "heavy_export",
  "heavy_sync",
  "mystery",
];

function job(r: () => number, n: number): Record<string, unknown> {
  const type = pick(r, TYPES);
  const payload = pick(r, [
    null,
    {},
    { function_name: "fn-a", data: { x: n } },
    { function_name: "fn-b" },
    { provider: "custom", function_name: "fn-c", data: null },
    { automationId: `a-${n}`, lead_id: "l-1" },
  ]);
  return { id: `job-${n}`, tenant_id: "t-1", job_type: type, payload };
}

/** Claims: some jobs, then empty, an error or more jobs than allowed. */
function claims(r: () => number): Array<unknown> {
  const list: Array<unknown> = [];
  const n = Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    list.push(r() < 0.1 ? [] : [job(r, i)]);
  }
  list.push(pick(r, [[], null, new Status(500, { message: "claim failed" })]));
  return list;
}

function functionAnswer(r: () => number): () => unknown {
  const kind = pick(r, ["ok", "fail-json", "fail-text", "not-json", "throw"]);
  return () => {
    if (kind === "throw") {
      throw new TypeError("connection refused");
    }
    if (kind === "ok") {
      return pick(r, [{ success: true }, { success: false, error: "bad" }, {}]);
    }
    if (kind === "not-json") {
      return new Response("<html>", { status: 200 });
    }
    return kind === "fail-json"
      ? new Status(502, { error: "upstream" })
      : new Response("oops", { status: 503 });
  };
}

/** Scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed);
  const queue = claims(r);
  const breaker = pick(r, [true, true, false, null]);
  // Some queues never run dry, so the per-call limit decides how many run.
  const endless = r() < 0.15;
  const answer = functionAnswer(r);
  const user =
    r() < 0.7
      ? { id: "user-1", aud: "authenticated" }
      : new Status(401, { msg: "bad jwt" });
  const routes: Array<Route> = [
    (call: Call) =>
      new URL(call.url).pathname === "/auth/v1/user" ? user : undefined,
    rest("POST", "rpc/claim_next_job", () =>
      endless ? [job(r, 99)] : (queue.shift() ?? []),
    ),
    rest("POST", "rpc/check_circuit_breaker", () => breaker),
    rest("POST", "rpc/complete_job", null),
    rest("POST", "rpc/record_integration_result", null),
    (call: Call) =>
      call.url.includes("/functions/v1/") ? answer() : undefined,
  ];
  const auth = pick(r, [
    null,
    "Bearer service-key",
    "Bearer user-token",
    "Bearer user-token",
    "Basic x",
    "Bearer ",
  ]);
  const body = pick(r, [
    "",
    "not json",
    "{}",
    JSON.stringify({ max_jobs: pick(r, [1, 3, 0, 100, "2"]) }),
    JSON.stringify({ job_types: ["automation"], max_jobs: 2 }),
  ]);
  return {
    request: new Request("http://fn.test/process-job-queue", {
      method: r() < 0.04 ? "OPTIONS" : "POST",
      headers: auth ? { Authorization: auth } : {},
      body: body || null,
    }),
    routes,
  };
}
