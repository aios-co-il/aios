/**
 * One seeded world for the import-leads-from-sheets characterization test:
 * the caller, the request body, the sheet Google answers, the tenant's
 * statuses and leads, and which writes fail, behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { leadPipelineStagesForTenant } from "../_shared/testing/lead-pipeline-stage-rows.ts";
import {
  cell,
  EMAILS,
  ilike,
  LEGACY_HEADERS,
  MAPPED_FIELDS,
  PHONES,
} from "./sheet-rows.test-fixture.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

function sheet(rnd: () => number): Array<Array<string>> {
  const legacy = rnd() < 0.4;
  const names = legacy ? Object.keys(LEGACY_HEADERS) : MAPPED_FIELDS;
  const cols = names.filter(() => rnd() < 0.6);
  const fields = cols.map((h) => (legacy ? LEGACY_HEADERS[h] : h));
  const rows = Array.from({ length: Math.floor(rnd() * 7) }, () =>
    fields.map((f) => cell(rnd, f)),
  );
  return [legacy ? cols : cols.map((c) => ` Col ${c} `), ...rows];
}

function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.85 ? TENANT : OTHER,
    phone: pick(rnd, [...PHONES, null]),
    email: pick(rnd, [...EMAILS, null]),
    company_name: `Old ${i}`,
    contact_name: pick(rnd, [null, "Ron"]),
    notes: pick(rnd, [null, "old note"]),
    monthly_budget: pick(rnd, [null, 900]),
    status: pick(rnd, ["new", "won"]),
  }));
}

function membership(rnd: () => number): Array<Row> {
  const tenant = pick(rnd, [TENANT, TENANT, TENANT, TENANT, OTHER, null]);
  return tenant ? [{ tenant_id: tenant, user_id: USER }] : [];
}

function err(message: string): Response {
  return Response.json({ message, code: "23505" }, { status: 409 });
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const values = sheet(rnd);
  const roll = rnd();
  const fieldMap =
    values[0].length && values[0][0].startsWith(" Col ")
      ? Object.fromEntries(values[0].map((h) => [h.trim(), h.trim().slice(4)]))
      : undefined;
  const body: Row = {
    sheetId: roll < 0.03 ? undefined : "sheet-1",
    range: pick(rnd, [undefined, "Leads!A:K"]),
    tenantId: pick(rnd, [TENANT, TENANT, TENANT, TENANT, undefined, OTHER]),
    agencyId: pick(rnd, [undefined, "agency-1"]),
    addNotesAsUpdates: pick(rnd, [undefined, true, false]),
    fetchHeadersOnly: rnd() < 0.1,
    fieldMap: rnd() < 0.1 ? undefined : fieldMap,
  };
  const auth =
    roll < 0.06 ? null : roll < 0.09 ? "Bearer bad" : "Bearer user-token";
  const fail = {
    sheet: rnd() < 0.05,
    insert: rnd() < 0.1,
    update: rnd() < 0.1,
    note: rnd() < 0.1,
    google: rnd() < 0.03,
  };
  const leadRows = leads(rnd);
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      tenant_users: membership(rnd),
      lead_statuses: [
        { tenant_id: TENANT, status_key: "new", label: "חדש" },
        { tenant_id: TENANT, status_key: "won", label: "Closed " },
        { tenant_id: OTHER, status_key: "lost", label: "בטיפול" },
      ],
      lead_pipeline_stages: [
        ...leadPipelineStagesForTenant(TENANT, "new"),
        ...leadPipelineStagesForTenant(TENANT, "won").map((row) => ({
          ...row,
          sort_order: 1,
        })),
        ...leadPipelineStagesForTenant(OTHER, "lost"),
      ],
      leads: leadRows,
    },
    rpc: { is_super_admin: () => false },
    other: () =>
      fail.sheet
        ? new Response("quota", { status: 429 })
        : Response.json({ values: rnd() < 0.05 ? [values[0]] : values }),
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const path = url.pathname;
    if (path === "/rest/v1/leads" && url.searchParams.has("email")) {
      http.calls.push({ method: req.method, url, body: null });
      const pattern = `${url.searchParams.get("email")}`.slice(6);
      const tenant = `${url.searchParams.get("tenant_id")}`.slice(3);
      const found = leadRows.filter(
        (l) => `${l.tenant_id}` === tenant && ilike(l.email, pattern),
      );
      const one = req.headers.get("accept")?.includes("object");
      return one ? Response.json(found[0] ?? null) : Response.json(found);
    }
    if (path === "/rest/v1/leads" && req.method === "POST" && fail.insert) {
      await http.fetch(req);
      return err("duplicate lead");
    }
    if (path === "/rest/v1/leads" && req.method === "PATCH" && fail.update) {
      await http.fetch(req);
      return err("update refused");
    }
    if (path === "/rest/v1/lead_updates" && fail.note) {
      await http.fetch(req);
      return err("note refused");
    }
    return await http.fetch(req);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    GOOGLE_API_KEY: fail.google ? null : "google-key",
  };
  return { body, auth, env, fetch, http };
}
