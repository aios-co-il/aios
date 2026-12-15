// Seeded webhook-task-intake requests and the database each one meets, for
// handler.characterization.test.ts. Every branch of the handler is reachable:
// the required secret, update and create, tenant by id or slug, name lookups,
// update/insert errors and the automation trigger.
import {
  type Call,
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export type Scenario = {
  secret: string | null;
  request: Request;
  routes: Array<Route>;
};

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function body(rnd: () => number): Record<string, unknown> {
  function pick<T>(xs: Array<T>): T {
    return xs[Math.floor(rnd() * xs.length)];
  }
  return {
    action: pick(["create", "update", undefined, undefined]),
    task_id: pick(["TASK1", undefined]),
    tenant_id: pick(["T1", undefined, undefined]),
    tenant_slug: pick(["acme", undefined]),
    title: pick(["Call Dana", undefined, ""]),
    notes: pick(["bring docs", undefined]),
    due_date: pick(["2026-12-20", undefined]),
    due_time: pick(["10:00", undefined]),
    priority: pick([2, 0, undefined]),
    status: pick(["done", "open", undefined]),
    campaigner_name: pick(["Yuval", undefined]),
    campaigner_id: pick(["CP1", undefined, undefined]),
    client_name: pick(["Acme Dental", undefined]),
    client_id: pick(["C1", undefined, undefined]),
    agency_id: pick(["AG1", undefined, undefined]),
    lead_name: pick(["Beta", undefined]),
    lead_id: pick(["L1", undefined, undefined]),
    sales_person_name: pick(["Noa", undefined]),
    sales_person_id: pick(["SP1", undefined, undefined]),
  };
}

function routes(rnd: () => number): Array<Route> {
  const hit = (row: Record<string, unknown>) => (rnd() < 0.6 ? [row] : []);
  const agencies = [
    rnd() < 0.5 ? [{ id: "AG-default" }] : [],
    rnd() < 0.5 ? [{ id: "AG-first" }] : [],
    rnd() < 0.5 ? [{ agency_id: "AG-shared" }] : [],
  ];
  let agencyCall = 0;
  return [
    rest("GET", "tenants", rnd() < 0.8 ? [{ id: "T-slug" }] : []),
    rest("GET", "tasks", rnd() < 0.6 ? [{ tenant_id: "T-task" }] : []),
    rest("GET", "agencies", () => agencies[Math.min(agencyCall++, 1)]),
    rest("GET", "agency_tenant_access", agencies[2]),
    rest("GET", "campaigners", hit({ id: "CP-n", full_name: "Yuval" })),
    rest("GET", "clients", hit({ id: "C-n", name: "Acme Dental" })),
    rest("GET", "leads", hit({ id: "L-n", company_name: "Beta" })),
    rest("GET", "sales_people", hit({ id: "SP-n", full_name: "Noa" })),
    rest("PATCH", "tasks", (call: Call) =>
      rnd() < 0.2
        ? new Status(400, { message: "bad column", code: "42703" })
        : [
            {
              id: "TASK1",
              tenant_id: rnd() < 0.9 ? "T-row" : null,
              title: "Old",
              status: "open",
              campaigner_id: null,
              client_id: null,
              lead_id: null,
              ...(call.body as object),
            },
          ],
    ),
    rest("POST", "tasks", (call: Call) =>
      rnd() < 0.15
        ? new Status(409, { message: "dup", code: "23505" })
        : [{ id: "TASK-new", ...(call.body as object) }],
    ),
    external(
      "/functions/v1/trigger-automation",
      rnd() < 0.7
        ? { ok: true }
        : rnd() < 0.5
          ? new Status(500, { error: "boom" })
          : new Response("not json", { status: 200 }),
    ),
  ];
}

export function scenario(seed: number): Scenario {
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  const secret = rnd() < 0.9 ? "s3cret" : null;
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const query = new URLSearchParams();
  const how = rnd();
  if (how < 0.6) {
    headers["x-webhook-secret"] = rnd() < 0.9 ? "s3cret" : "bad";
  } else if (how < 0.85) {
    query.set("secret", rnd() < 0.9 ? "s3cret" : "bad");
  }
  const method = rnd() < 0.05 ? "OPTIONS" : "POST";
  const json = rnd() < 0.95;
  const request = new Request(`http://edge.test/webhook-task-intake?${query}`, {
    method,
    headers,
    body:
      method === "POST"
        ? json
          ? JSON.stringify(body(rnd))
          : "{not json"
        : null,
  });
  return { secret, request, routes: routes(rnd) };
}
