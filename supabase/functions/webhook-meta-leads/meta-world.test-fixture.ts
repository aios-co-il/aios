/**
 * One seeded world for the webhook-meta-leads characterization test: the
 * request (verification GET or lead POST, URL parameters, body), the
 * tenants, agencies and existing leads, and whether inserts fail.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { leadPipelineStagesForTenant } from "../_shared/testing/lead-pipeline-stage-rows.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { payload } from "./meta-payloads.test-fixture.ts";

export const SUPABASE_URL = "http://supabase.test";
const TENANT = "11111111-1111-4111-8111-111111111111";
type Row = Record<string, unknown>;

/** The tenant's agencies: default, first active, shared, or none. */
function agencies(rnd: () => number): Record<string, Array<Row>> {
  const roll = rnd();
  /** An agency the tenant owns. */
  function own(is_default: boolean) {
    return {
      id: is_default ? "agency-default" : "agency-first",
      tenant_id: TENANT,
      status: "active",
      is_default,
      created_at: "2026-01-01",
    };
  }
  return {
    agencies: roll < 0.4 ? [own(true)] : roll < 0.6 ? [own(false)] : [],
    agency_tenant_access:
      roll >= 0.6 && roll < 0.8
        ? [{ agency_id: "agency-shared", accessing_tenant_id: TENANT }]
        : [],
  };
}

/** Whether a lead column passes an `ilike.` pattern (% wildcards only). */
function ilike(value: unknown, pattern: string): boolean {
  const re = pattern
    .split("%")
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${re}$`, "i").test(String(value ?? ""));
}

/** The webhook URL's query string for this world. */
function query(rnd: () => number): string {
  const params = new URLSearchParams();
  if (rnd() < 0.8) {
    params.set("tenant_id", pick(rnd, [TENANT, TENANT, TENANT, "nobody"]));
  }
  if (rnd() < 0.3) {
    params.set(
      "agency_id",
      pick(rnd, ["agency-default", "agency-shared", "x"]),
    );
  }
  const secret = pick(rnd, [
    "s3cret",
    "s3cret",
    "s3cret",
    "s3cret",
    "wrong",
    "",
  ]);
  if (secret) {
    params.set("secret", secret);
  }
  if (rnd() < 0.3) {
    params.set("source", pick(rnd, ["facebook", ""]));
  }
  return params.toString();
}

/** The seeded world: the request, the environment and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const leads: Array<Row> = [0, 1]
    .filter(() => rnd() < 0.5)
    .map((i) => ({
      id: `lead-${i}`,
      tenant_id: rnd() < 0.8 ? TENANT : "other",
      phone: pick(rnd, ["0501234567", "972501234567", "+972-3-7654321"]),
      email: pick(rnd, ["dana@acme.co.il", "x@y.z"]),
    }));
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenants: rnd() < 0.9 ? [{ id: TENANT }] : [],
      lead_pipeline_stages: leadPipelineStagesForTenant(TENANT),
      ...agencies(rnd),
    },
  });
  const failInsert = rnd() < 0.1;
  const calls: Array<[string, string, unknown]> = [];
  /** The fake network: ilike reads of leads, failing inserts, the rest. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const text = await req.clone().text();
    calls.push([req.method, url.toString(), text ? JSON.parse(text) : null]);
    if (url.pathname === "/rest/v1/leads" && req.method === "GET") {
      const tenant = (url.searchParams.get("tenant_id") ?? "").slice(3);
      const [col, expr] = [...url.searchParams].find(([, v]) =>
        v.startsWith("ilike."),
      ) ?? ["", ""];
      return Response.json(
        leads
          .filter((l) => l.tenant_id === tenant)
          .filter((l) => ilike(l[col], expr.slice(6)))
          .map((l) => ({ id: l.id })),
      );
    }
    if (url.pathname === "/rest/v1/leads" && failInsert) {
      return Response.json({ message: "insert refused" }, { status: 409 });
    }
    return await http.fetch(req);
  }
  const env: Record<string, string | null> = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    META_WEBHOOK_VERIFY_TOKEN: rnd() < 0.5 ? "verify-me" : null,
    META_LEADS_WEBHOOK_SECRET: rnd() < 0.92 ? "s3cret" : null,
  };
  const method = pick(rnd, ["POST", "POST", "POST", "POST", "GET", "OPTIONS"]);
  const base = `${SUPABASE_URL}/functions/v1/webhook-meta-leads`;
  let req: Request;
  if (method === "GET") {
    const token = pick(rnd, ["verify-me", "marketing-captain-meta", "wrong"]);
    const mode = pick(rnd, ["subscribe", "subscribe", "unsubscribe"]);
    req = new Request(
      `${base}?hub.mode=${mode}&hub.verify_token=${token}&hub.challenge=ch-42`,
    );
  } else if (method === "OPTIONS") {
    req = new Request(base, { method });
  } else {
    req = new Request(`${base}?${query(rnd)}`, {
      method,
      body: payload(rnd),
    });
  }
  return { req, env, fetch, calls };
}
