/**
 * One seeded world for the sync-maskyoo-cdr characterization test: the
 * caller, the request body, the tenant's Maskyoo settings, its call logs,
 * leads and clients, and what Maskyoo answers, behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { cdrAnswer, PHONES } from "./cdr-rows.test-fixture.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

/** Rows of a phone-keyed table: some of the tenant, some of another. */
function phoneRows(rnd: () => number, prefix: string): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 3) }, (_, i) => ({
    id: `${prefix}-${i}`,
    tenant_id: rnd() < 0.8 ? TENANT : OTHER,
    phone: pick(rnd, PHONES),
  }));
}

/** Whether a value matches a PostgREST ilike pattern of the form %digits. */
function endsLike(value: unknown, pattern: string): boolean {
  return typeof value === "string" && value.endsWith(pattern.slice(1));
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const auth =
    roll < 0.06 ? null : roll < 0.12 ? "Bearer bad" : "Bearer user-token";
  const body: Row = {
    tenant_id: pick(rnd, [TENANT, TENANT, TENANT, TENANT, OTHER, undefined]),
    days: pick(rnd, [undefined, 3, "30", "x"]),
  };
  const settings = Array.from(
    { length: pick(rnd, [0, 1, 1, 1, 1, 1, 1, 1, 2]) },
    () => ({
      tenant_id: pick(rnd, [TENANT, TENANT, TENANT, OTHER]),
      is_active: rnd() < 0.95,
      base_url: pick(rnd, ["https://api.maskyoo.test/", "https://m.test"]),
      api_token: "tok-1",
    }),
  );
  const tables: Record<string, Array<Row>> = {
    maskyoo_settings: settings,
    call_logs: Array.from({ length: Math.floor(rnd() * 3) }, (_, i) => ({
      id: `log-${i}`,
      tenant_id: rnd() < 0.85 ? TENANT : OTHER,
      provider: "maskyoo",
      provider_call_id: `u-${Math.floor(rnd() * 4)}`,
    })),
    leads: phoneRows(rnd, "lead"),
    clients: phoneRows(rnd, "client"),
  };
  // Its own generator, so the worlds drawn before these rows stay the same.
  const own = rng(seed ^ 0x5bd1e995);
  tables.tenant_users = [
    { user_id: USER, tenant_id: own() < 0.85 ? TENANT : OTHER },
  ];
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables,
    rpc: { is_super_admin: () => false },
    other: cdrAnswer(rnd),
  });
  /** The fake, with the phone ilike reads of leads and clients served here. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const table = url.pathname.replace("/rest/v1/", "");
    const phone = url.searchParams.get("phone");
    if (
      phone?.startsWith("ilike.") &&
      (table === "leads" || table === "clients")
    ) {
      http.calls.push({ method: req.method, url, body: null });
      const tenant = `${url.searchParams.get("tenant_id")}`.slice(3);
      const found = tables[table].filter(
        (r) => r.tenant_id === tenant && endsLike(r.phone, phone.slice(6)),
      );
      const one = req.headers.get("accept")?.includes("object");
      if (!one) {
        return Response.json(found);
      }
      return found.length === 1
        ? Response.json(found[0])
        : Response.json({ code: "PGRST116", message: "rows" }, { status: 406 });
    }
    return await http.fetch(req);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  };
  return { body, auth, env, fetch, http };
}
