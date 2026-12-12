/**
 * One seeded world for the merge-duplicate-leads characterization test: the
 * caller and their roles, the request body, the tenant's leads (phones in
 * every format, some shared), the rows hanging off each lead, and which
 * database step fails.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

import {
  hanging,
  leads,
  MOVED,
  OTHER,
  type Row,
  TENANT,
  USER,
} from "./merge-rows.test-fixture.ts";

export const SUPABASE_URL = "http://supabase.test";

const FAILS = ["", "", "", "", "leads", "chat_contact_tags", "tasks", "delete"];

/** The ids an `in.(...)` lead_id filter names. */
function inIds(url: URL): Array<string> {
  const arg = url.searchParams.get("lead_id") ?? "";
  return arg.replace(/^in\.\(|\)$/g, "").split(",");
}

/** The seeded world: the request and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const auth =
    roll < 0.04 ? null : roll < 0.07 ? "Bearer bad" : "Bearer user-token";
  const body = pick(rnd, [
    { tenant_id: TENANT },
    { tenant_id: TENANT, dry_run: false },
    { tenant_id: TENANT, dry_run: false },
    { tenant_id: TENANT, dry_run: false },
    { tenant_id: TENANT, dry_run: false },
    { tenant_id: TENANT, dry_run: 0 },
    { tenant_id: TENANT, dry_run: true },
    { tenant_id: OTHER, dry_run: false },
    {},
    "not-json",
  ]);
  const acting = rnd() < 0.9 ? TENANT : OTHER;
  const owner = rnd() < 0.8;
  const superAdmin = rnd() < 0.2;
  const fail = pick(rnd, FAILS);
  const leadRows = leads(rnd);
  const tables = hanging(
    rnd,
    leadRows.map((l) => `${l.id}`),
  );
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: { leads: leadRows, ...tables },
    rpc: {
      get_user_tenant_id: () => acting,
      has_role: () => owner,
      is_super_admin: () => superAdmin,
      get_duplicate_lead_phones: () => [],
    },
    failing: fail === "leads" ? { leads: "read failed" } : {},
  });
  /** The fake network: HEAD counts and the failing write of this world. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const table = url.pathname.replace("/rest/v1/", "");
    if (req.method === "HEAD") {
      const res = await http.fetch(
        new Request(req.url, { headers: req.headers }),
      );
      const rows = (await res.json()) as Array<Row>;
      return new Response(null, {
        status: 200,
        headers: { "content-range": `*/${rows.length}` },
      });
    }
    const writes = req.method === "PATCH" || req.method === "POST";
    if (writes && table === fail) {
      await http.fetch(req);
      return Response.json(
        { message: `${table} write refused` },
        { status: 409 },
      );
    }
    if (req.method === "DELETE" && fail === "delete") {
      await http.fetch(req);
      return Response.json({ message: "delete refused" }, { status: 409 });
    }
    if (req.method === "PATCH" && MOVED.includes(table)) {
      await http.fetch(req);
      const ids = inIds(url);
      return Response.json(
        (tables[table] ?? [])
          .filter((r) => ids.includes(`${r.lead_id}`))
          .map((r) => ({ id: r.id })),
      );
    }
    return await http.fetch(req);
  }
  const request = new Request(
    `${SUPABASE_URL}/functions/v1/merge-duplicate-leads`,
    {
      method: rnd() < 0.05 ? "OPTIONS" : "POST",
      headers: auth ? { Authorization: auth } : {},
      body: undefined as BodyInit | undefined,
    },
  );
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    request: () =>
      request.method === "OPTIONS"
        ? new Request(request.url, { method: "OPTIONS" })
        : new Request(request.url, {
            method: "POST",
            headers: request.headers,
            body: text,
          }),
    fetch,
    http,
  };
}
