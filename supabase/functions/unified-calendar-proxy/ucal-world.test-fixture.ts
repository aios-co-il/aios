/**
 * One seeded world for the unified-calendar-proxy characterization test:
 * the tenant's calendar integration rows, the Unified.to API key, and what
 * Unified.to answers each call.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { request, SUPABASE_URL, TENANT } from "./ucal-request.test-fixture.ts";

type Row = Record<string, unknown>;

/** The tenant's integration rows: connected, half-set or missing. */
function integrations(rnd: () => number): Array<Row> {
  return [0, 1, 2]
    .filter(() => rnd() < 0.85)
    .map((i) => ({
      tenant_id: pick(rnd, [TENANT, TENANT, TENANT, "other-tenant"]),
      integration_type: pick(rnd, [
        "unified_calendar",
        "unified_calendar",
        "x",
      ]),
      settings: pick(rnd, [
        { unified_connection_id: `conn-${i}` },
        { unified_connection_id: `conn-${i}` },
        { unified_connection_id: `conn-${i}` },
        {},
        null,
      ]),
    }));
}

/** Calendar events in the shapes Unified.to returns. */
function events(rnd: () => number): unknown {
  if (rnd() < 0.1) {
    return { message: "not a list" };
  }
  return [0, 1, 2]
    .filter(() => rnd() < 0.6)
    .map((i) => ({
      id: `e${i}`,
      ...(rnd() < 0.5 ? { title: "T" } : rnd() < 0.5 ? { subject: "S" } : {}),
      ...(rnd() < 0.5
        ? { description: "D" }
        : rnd() < 0.5
          ? { notes: "N" }
          : {}),
      ...(rnd() < 0.5 ? { start_at: "s1" } : { start: "s2" }),
      ...(rnd() < 0.5 ? { end_at: "e1" } : rnd() < 0.5 ? { end: "e2" } : {}),
      ...(rnd() < 0.5 ? { timezone: "UTC" } : {}),
      ...(rnd() < 0.5 ? { calendar_id: "cal-1" } : {}),
    }));
}

/** What Unified.to answers: a status and a JSON or unreadable body. */
function unifiedAnswer(rnd: () => number, method: string): Response {
  const status = pick(rnd, [200, 200, 200, 400, 500]);
  if (rnd() < 0.1) {
    return new Response("<html>oops</html>", { status });
  }
  const ok = status === 200;
  const data = !ok
    ? pick(rnd, [{ message: "bad request" }, {}, null])
    : method === "GET"
      ? events(rnd)
      : pick(rnd, [
          { id: "evt-9", web_url: "https://cal/evt-9" },
          { id: "evt-9" },
          {},
        ]);
  return Response.json(data, { status });
}

/** The seeded world: the request, the environment and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const superAdmin = rnd() < 0.1;
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: integrations(rnd),
      tenant_users:
        rnd() < 0.85 ? [{ tenant_id: TENANT, user_id: "user-1" }] : [],
    },
    rpc: { is_super_admin: () => superAdmin },
    users: { good: "user-1" },
    failing:
      rnd() < 0.08 ? { tenant_integrations: "integrations down" } : undefined,
  });
  const calls: Array<unknown> = [];
  /** The fake network: Unified.to answers per call, Supabase from memory. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    if (req.url.startsWith(SUPABASE_URL)) {
      return await http.fetch(req);
    }
    const text = await req.text();
    calls.push([req.method, req.url, req.headers.get("authorization"), text]);
    return unifiedAnswer(rnd, req.method);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    UNIFIED_API_KEY: rnd() < 0.06 ? null : "unified-key",
  };
  return { req: request(rnd), env, fetch, calls, http };
}
