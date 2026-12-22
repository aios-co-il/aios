/**
 * One seeded world for the make-maskyoo-call characterization test: the
 * caller, the request body, the tenant's Maskyoo and telephony settings, and
 * what Maskyoo answers, behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

/** The tenants' Maskyoo settings rows. */
function maskyooSettings(rnd: () => number): Array<Row> {
  const count = pick(rnd, [0, 1, 1, 1, 1, 1, 2]);
  return Array.from({ length: count }, () => ({
    tenant_id: pick(rnd, [TENANT, TENANT, TENANT, TENANT, OTHER]),
    is_active: rnd() < 0.9,
    base_url: pick(rnd, ["https://api.maskyoo.test/", "https://m.test"]),
    click2call_service: pick(rnd, [null, "", "onetouch", "c2c"]),
    api_token: pick(rnd, ["tok-1", "tok-2"]),
    default_user_phone: pick(rnd, [null, "0509990000"]),
  }));
}

/** What Maskyoo's click-to-call endpoint answers. */
function maskyooAnswer(rnd: () => number): () => Response {
  const roll = rnd();
  if (roll < 0.1) {
    return () => new Response("<html>oops</html>", { status: 500 });
  }
  if (roll < 0.2) {
    return () => new Response("plain ok", { status: 200 });
  }
  const body = {
    status: pick(rnd, [
      undefined,
      { code: "200" },
      { code: "401", msg: "bad" },
    ]),
    result: pick(rnd, [undefined, {}, { call_uuid: "uuid-r" }]),
    call_uuid: pick(rnd, [undefined, "uuid-top"]),
  };
  return () => Response.json(body, { status: rnd() < 0.1 ? 403 : 200 });
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const auth =
    roll < 0.06 ? null : roll < 0.12 ? "Bearer bad" : "Bearer user-token";
  const body: Row = {
    to_number:
      rnd() < 0.06 ? undefined : pick(rnd, ["0521112222", "+972531234567"]),
    tenant_id: pick(rnd, [TENANT, TENANT, TENANT, TENANT, OTHER, undefined]),
    lead_id: pick(rnd, [undefined, "", "lead-1"]),
    client_id: pick(rnd, [undefined, "", "client-1"]),
    from_number: pick(rnd, [undefined, undefined, "0541231234"]),
  };
  const tables = {
    maskyoo_settings: maskyooSettings(rnd),
    telephony_settings:
      rnd() < 0.5
        ? [
            {
              tenant_id: pick(rnd, [TENANT, OTHER]),
              user_id: USER,
              personal_phone: pick(rnd, [null, "0502223333"]),
              virtual_number: "035550000",
            },
          ]
        : [],
  };
  const failLogs = rnd() < 0.08;
  // Its own generator, so the worlds drawn before these rows stay the same.
  const own = rng(seed ^ 0x5bd1e995);
  Object.assign(tables, {
    tenant_users: [{ user_id: USER, tenant_id: own() < 0.85 ? TENANT : OTHER }],
    leads: [{ id: "lead-1", tenant_id: own() < 0.9 ? TENANT : OTHER }],
    clients: [{ id: "client-1", tenant_id: own() < 0.9 ? TENANT : OTHER }],
  });
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables,
    rpc: { is_super_admin: () => false },
    failing: failLogs ? { call_logs: "insert refused" } : {},
    other: maskyooAnswer(rnd),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  };
  return { body, auth, env, fetch: http.fetch, http };
}
