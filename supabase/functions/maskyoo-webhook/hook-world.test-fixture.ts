/**
 * One seeded world for the maskyoo-webhook characterization test: the
 * tenant's Maskyoo settings and secret, its leads, clients and known
 * numbers, its first user, earlier logs of the call, and which write fails.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { request, SUPABASE_URL, TENANT } from "./hook-request.test-fixture.ts";

type Row = Record<string, unknown>;

const LEAD_PHONES = ["0501234567", "972-50-123-4567", "0527654321"];

/** Whether a column passes an `ilike.` pattern (% wildcards only). */
function ilike(value: unknown, pattern: string): boolean {
  const re = pattern
    .split("%")
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${re}$`, "i").test(String(value ?? ""));
}

/** Rows of a table the webhook reads by phone. */
function phoneRows(
  rnd: () => number,
  prefix: string,
  phones: Array<string>,
): Array<Row> {
  return [0, 1, 2]
    .filter(() => rnd() < 0.5)
    .map((i) => ({
      id: `${prefix}-${i}`,
      tenant_id: rnd() < 0.85 ? TENANT : "other",
      phone: pick(rnd, phones),
    }));
}

/** The tables of this world. */
function tables(rnd: () => number): Record<string, Array<Row>> {
  const secret = pick(rnd, ["s3cret", "s3cret", "", null]);
  return {
    maskyoo_settings:
      rnd() < 0.9 ? [{ tenant_id: TENANT, webhook_secret: secret }] : [],
    maskyoo_numbers:
      rnd() < 0.7
        ? [
            {
              id: "num-1",
              tenant_id: TENANT,
              phone_last9: "737654321",
              client_id: pick(rnd, [null, "client-num", "client-num"]),
              is_ignored: rnd() < 0.25,
              label: pick(rnd, [null, "Known"]),
            },
          ]
        : [],
    tenant_users:
      rnd() < 0.92
        ? [{ tenant_id: TENANT, user_id: "user-1", created_at: "2026-01-01" }]
        : [],
    call_logs:
      rnd() < 0.3
        ? [
            {
              id: "log-1",
              tenant_id: TENANT,
              provider: "maskyoo",
              provider_call_id: "call-1",
            },
          ]
        : [],
  };
}

/** The seeded world: the request, the environment and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const people: Record<string, Array<Row>> = {
    leads: phoneRows(rnd, "lead", LEAD_PHONES),
    clients: phoneRows(rnd, "client", [...LEAD_PHONES, "0521110000"]),
  };
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: tables(rnd),
  });
  const fail = pick(rnd, ["", "", "", "", "call_logs", "maskyoo_numbers"]);
  const calls: Array<[string, string, unknown]> = [];
  /** The fake network: ilike phone reads, failing writes, the rest. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const table = url.pathname.replace("/rest/v1/", "");
    const text = await req.clone().text();
    calls.push([req.method, url.toString(), text ? JSON.parse(text) : null]);
    if (req.method === "GET" && table in people) {
      const tenant = (url.searchParams.get("tenant_id") ?? "").slice(3);
      const like = (url.searchParams.get("phone") ?? "").slice(6);
      const rows = people[table]
        .filter((r) => r.tenant_id === tenant && ilike(r.phone, like))
        .map((r) => ({ id: r.id }));
      if (!req.headers.get("accept")?.includes("vnd.pgrst.object")) {
        return Response.json(rows);
      }
      return rows.length === 1
        ? Response.json(rows[0])
        : Response.json({ code: "PGRST116", message: "rows" }, { status: 406 });
    }
    if (req.method !== "GET" && table === fail) {
      return Response.json({ message: `${table} refused` }, { status: 409 });
    }
    return await http.fetch(req);
  }
  const env = {
    SUPABASE_URL: rnd() < 0.03 ? null : SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  };
  return { req: request(rnd), env, fetch, calls };
}
