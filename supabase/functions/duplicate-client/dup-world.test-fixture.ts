/**
 * One seeded world for the duplicate-client characterization test: the
 * caller, the request body, the source client the caller can see, its
 * contacts, team and credentials, and which writes fail, behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

/** Up to three child rows of one client with these columns. */
function children(
  rnd: () => number,
  clientId: string,
  columns: Row,
): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({
    id: `child-${i}`,
    client_id: rnd() < 0.85 ? clientId : "client-other",
    ...columns,
  }));
}

/** The source client row, with the keys the copy drops or resets. */
function sourceClient(rnd: () => number): Row {
  return {
    id: "client-1",
    tenant_id: TENANT,
    name: "Acme",
    status: pick(rnd, ["active", "onboarding"]),
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
    manychat_subscriber_id: pick(rnd, [null, "mc-1"]),
    whatsapp_group_id: pick(rnd, [null, "g-1"]),
    whatsapp_avatar_url: pick(rnd, [null, "https://img"]),
    phone: pick(rnd, [null, "0521112222"]),
  };
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const auth =
    roll < 0.06 ? null : roll < 0.12 ? "Bearer bad" : "Bearer user-token";
  const body: Row = {
    clientId:
      rnd() < 0.06
        ? undefined
        : pick(rnd, ["client-1", "client-1", "client-x"]),
    newName:
      rnd() < 0.1
        ? pick(rnd, ["   ", undefined])
        : pick(rnd, ["Acme copy", "  Acme 2  "]),
    includeContacts: pick(rnd, [undefined, true, false]),
    includeTeam: pick(rnd, [undefined, true, false]),
    includeCredentials: pick(rnd, [undefined, true, false]),
  };
  const tables = {
    clients: rnd() < 0.9 ? [sourceClient(rnd)] : [],
    client_contacts: children(rnd, "client-1", {
      contact_name: "Dana",
      email: pick(rnd, [null, "d@x.co"]),
      phone: "0501112222",
      role: "owner",
      is_primary: rnd() < 0.5,
    }),
    client_team: children(rnd, "client-1", {
      campaigner_id: "camp-1",
      role_on_account: "lead",
      allocation_percent: 50,
      campaigner_payment: null,
      start_date: "2026-01-01",
      end_date: null,
      notes: null,
    }),
    client_credentials: children(rnd, "client-1", {
      service_name: "fb",
      username: "u",
      password: "p",
      url: null,
      notes: null,
    }),
  };
  const insertFails = rnd() < 0.08;
  // Child tables whose copy insert fails (their reads still answer).
  const refused = new Set(
    ["client_contacts", "client_team", "client_credentials"].filter(
      () => rnd() < 0.15,
    ),
  );
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables,
  });
  /** The fake, with the copy's inserts failing where this world says. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const table = url.pathname.replace("/rest/v1/", "");
    const fails =
      req.method === "POST" &&
      (refused.has(table) || (insertFails && table === "clients"));
    if (fails) {
      await http.fetch(req);
      return Response.json(
        { message: "duplicate key", code: "23505" },
        { status: 409 },
      );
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
