/**
 * One seeded world for the webhook-maskyoo-intake characterization test: the
 * Maskyoo call (maskyoo-request.test-fixture.ts), the tenant's leads,
 * agencies and pipeline, and how the database and trigger-automation answer.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  OTHER,
  request,
  SUPABASE_URL,
  TENANT,
} from "./maskyoo-request.test-fixture.ts";

export { SUPABASE_URL };
type Row = Record<string, unknown>;

const STORED = [null, "0501234567", "972527654321", "054-111-2222", "1212"];

/** The tenant's leads, with phones stored in every format. */
function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 5) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.85 ? TENANT : OTHER,
    phone: pick(rnd, STORED),
    contact_name: pick(rnd, [null, "", "Avi"]),
    notes: pick(rnd, [null, "", "old note"]),
    source: pick(rnd, [null, "cold_call", "facebook"]),
    first_source: pick(rnd, [null, "google"]),
    created_at: "2026-11-01T08:00:00Z",
    first_created_at: pick(rnd, [null, "2026-10-01T08:00:00Z"]),
  }));
}

/** Some of the tenant's agencies: default, first owned and paused. */
function agencies(rnd: () => number): Array<Row> {
  return [
    { id: "ag-default", tenant_id: TENANT, status: "active", is_default: true },
    { id: "ag-first", tenant_id: TENANT, status: "active", is_default: false },
    { id: "ag-off", tenant_id: TENANT, status: "paused", is_default: true },
  ].filter(() => rnd() < 0.5);
}

/** What trigger-automation answers. */
function automation(kind: string): Response {
  if (kind === "throw") {
    throw new TypeError("network down");
  }
  return kind === "fail"
    ? Response.json({ error: "boom" }, { status: 400 })
    : Response.json({ ok: true });
}

/** The seeded world: the request and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const req = request(rnd);
  const roll = rnd();
  const fail =
    roll < 0.04
      ? "tenants"
      : roll < 0.1
        ? "insert"
        : roll < 0.18
          ? "patch"
          : "";
  const answers = Array.from({ length: 3 }, () =>
    pick(rnd, ["ok", "ok", "fail", "throw"]),
  );
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenants: rnd() < 0.95 ? [{ id: TENANT, name: "Acme" }] : [],
      leads: leads(rnd),
      agencies: agencies(rnd),
      agency_tenant_access:
        rnd() < 0.5
          ? [{ agency_id: "ag-shared", accessing_tenant_id: TENANT }]
          : [],
      lead_pipeline_stages: [
        {
          tenant_id: TENANT,
          stage_key: "fresh",
          is_active: rnd() < 0.6,
          sort_order: 2,
        },
        {
          tenant_id: TENANT,
          stage_key: "first",
          is_active: rnd() < 0.6,
          sort_order: 1,
        },
      ],
      lead_source_events: [],
    },
    failing: fail === "tenants" ? { tenants: "read failed" } : {},
    other: () => automation(answers.shift() ?? "ok"),
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const r = new Request(input, init);
    const path = new URL(r.url).pathname;
    const write = fail === "insert" ? "POST" : fail === "patch" ? "PATCH" : "";
    if (path === "/rest/v1/leads" && r.method === write) {
      http.calls.push({
        method: r.method,
        url: new URL(r.url),
        body: await r.clone().json(),
      });
      return Response.json({ message: "write refused" }, { status: 409 });
    }
    return await http.fetch(r);
  }
  const env = { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" };
  return { req, env, fetch, http };
}
