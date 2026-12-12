/**
 * One seeded world for the import-clients-from-sheets characterization
 * test: the request, the caller's session and tenant rows, the environment,
 * Google Sheets' answer and whether the clients insert fails.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { sheetAnswer } from "./sheet-rows.test-fixture.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";

/** The app's request: sheet id, range, session, or an unreadable body. */
function request(rnd: () => number): Request {
  const url = `${SUPABASE_URL}/functions/v1/import-clients-from-sheets`;
  if (rnd() < 0.05) {
    return new Request(url, { method: "OPTIONS" });
  }
  const body: Record<string, unknown> = {};
  if (rnd() < 0.95) {
    body.sheetId = pick(rnd, ["sheet-1", "sheet-1", "sheet-1", "sheet-1", ""]);
  }
  if (rnd() < 0.6) {
    body.range = pick(rnd, ["Clients!A:M", "  ", "", " B2:C9 "]);
  }
  const auth = pick(rnd, [
    "Bearer good",
    "Bearer good",
    "Bearer good",
    "Bearer bad",
    null,
  ]);
  return new Request(url, {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
    body: rnd() < 0.04 ? "{nope" : JSON.stringify(body),
  });
}

/** The caller's tenant rows: one, none or several. */
function tenantUsers(rnd: () => number) {
  const count = pick(rnd, [1, 1, 1, 1, 0, 2]);
  return Array.from({ length: count }, (_, i) => ({
    tenant_id: i === 0 ? TENANT : `tenant-${i}`,
    user_id: USER,
  }));
}

/** The seeded world: the request, the environment and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { good: USER },
    tables: { tenant_users: tenantUsers(rnd) },
    failing: rnd() < 0.08 ? { clients: "insert refused" } : undefined,
    other: () => sheetAnswer(rnd),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    GOOGLE_API_KEY: rnd() < 0.05 ? null : "google-key",
  };
  return { req: request(rnd), env, fetch: http.fetch, http };
}
