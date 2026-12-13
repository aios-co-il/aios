/**
 * One seeded world for the import-broadcast-list-sheet characterization test:
 * the caller, the request body, what Google answers, and the lists and RPC
 * results behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { fieldMapFor, sheetValues } from "./list-sheet.test-fixture.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const LIST = "44444444-4444-4444-8444-444444444444";
type Row = Record<string, unknown>;

/** What Google's values endpoint answers for this world. */
function google(rnd: () => number, values: Array<Array<unknown>>) {
  const roll = rnd();
  if (roll < 0.05) {
    return () => new Response("x".repeat(400), { status: 403 });
  }
  if (roll < 0.08) {
    return () => Response.json({});
  }
  return () => Response.json({ values });
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const values = sheetValues(rnd);
  const headers = values[0].map((h) => String(h).trim());
  const roll = rnd();
  const auth =
    roll < 0.05
      ? null
      : roll < 0.1
        ? "Bearer bad"
        : roll < 0.3
          ? "Bearer service-key"
          : "Bearer user-token";
  const sheetRoll = rnd();
  const body: Row = {
    listId: rnd() < 0.06 ? undefined : LIST,
    sheetId:
      sheetRoll < 0.04
        ? undefined
        : sheetRoll < 0.5
          ? "https://docs.google.com/spreadsheets/d/AbC-12_x/edit#gid=0"
          : " sheet-1 ",
    range: pick(rnd, [undefined, "Contacts!A:F"]),
    tenantId: pick(rnd, [undefined, undefined, TENANT, OTHER]),
    fetchHeadersOnly: rnd() < 0.15,
    fieldMap: rnd() < 0.08 ? undefined : fieldMapFor(rnd, headers),
  };
  const rpcFails = rnd() < 0.08;
  // Its own generator, so the worlds drawn before these tenant rows stay the same.
  const owner = rng(seed ^ 0x5bd1e995);
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER, "service-key": USER },
    tables: {
      user_active_tenant:
        rnd() < 0.85 ? [{ user_id: USER, tenant_id: TENANT }] : [],
      broadcast_lists:
        rnd() < 0.9
          ? [
              {
                id: LIST,
                tenant_id: pick(owner, [TENANT, TENANT, TENANT, OTHER]),
                member_count: 7,
              },
            ]
          : [],
      tenant_users: [
        { user_id: USER, tenant_id: owner() < 0.8 ? TENANT : OTHER },
      ],
    },
    rpc: {
      is_super_admin: () => false,
      broadcast_list_add_members: (args) =>
        Array.isArray(args.p_rows) ? args.p_rows.length - 1 : 0,
    },
    failing: rpcFails ? { broadcast_list_add_members: "rpc refused" } : {},
    other: google(rnd, values),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    GOOGLE_API_KEY: rnd() < 0.03 ? null : "google-key",
  };
  return { body, auth, env, fetch: http.fetch, http };
}
