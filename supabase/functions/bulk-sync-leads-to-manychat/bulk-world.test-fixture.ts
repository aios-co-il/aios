/**
 * One seeded world for the bulk-sync-leads-to-manychat characterization
 * test: the caller, the tenant's ManyChat integration and leads, and what
 * every ManyChat call answers (found, created, already exists, errors, non
 * JSON, thrown), behind one fake fetch.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

const PHONES = ["050-123 4567", "+972 52 765 4321", "0541112222", "abc"];
const NAMES = [null, "", "Dana", "Dana Cohen Levi"];
const ANSWERS = ["found", "none", "none", "error", "html", "throw"];
const CREATE = ["ok", "ok", "exists", "already", "fail", "html"];

function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.85 ? TENANT : OTHER,
    contact_name: pick(rnd, NAMES),
    company_name: pick(rnd, [null, "Acme"]),
    phone: rnd() < 0.15 ? null : pick(rnd, PHONES),
    email: pick(rnd, [null, "dana@acme.co.il"]),
    manychat_subscriber_id:
      rnd() < 0.2 ? pick(rnd, ["mc-1", "SYNC_CONFLICT"]) : null,
  }));
}

function integration(rnd: () => number): Array<Row> {
  const roll = rnd();
  if (roll < 0.08) {
    return [];
  }
  return [
    {
      tenant_id: TENANT,
      integration_type: "manychat",
      api_key: "mc-key",
      is_active: roll > 0.15,
    },
  ];
}

/** A ManyChat answer of one kind. */
function manychat(kind: string, id: string): Response {
  if (kind === "throw") {
    throw new TypeError("network down");
  }
  if (kind === "html") {
    return new Response("<html>busy</html>", { status: 502 });
  }
  if (kind === "found" || kind === "ok") {
    return Response.json({ status: "success", data: { id } });
  }
  if (kind === "already") {
    return Response.json({ status: "error", message: "Already opted out" });
  }
  if (kind === "exists") {
    return Response.json({
      status: "error",
      message: "Subscriber Already Exists",
    });
  }
  return Response.json({ status: "error", message: "bad" }, { status: 400 });
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const body: Row = {
    tenantId:
      roll < 0.04 ? undefined : pick(rnd, [TENANT, TENANT, TENANT, OTHER]),
    tagId: pick(rnd, [undefined, 42]),
    delayMs: pick(rnd, [undefined, 0, 250]),
  };
  const auth =
    roll > 0.97 ? null : roll > 0.94 ? "Bearer bad" : "Bearer user-token";
  const answers = Array.from({ length: 12 }, () => pick(rnd, ANSWERS));
  const create = pick(rnd, CREATE);
  const tag = pick(rnd, ["ok", "fail", "html"]);
  const fail = { read: rnd() < 0.05, update: rnd() < 0.1 };
  const leadRows = leads(rnd);
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      tenant_users: [
        { tenant_id: rnd() < 0.9 ? TENANT : OTHER, user_id: USER },
      ],
      tenant_integrations: integration(rnd),
      leads: leadRows,
    },
    rpc: { is_super_admin: () => false },
    other: (url) => {
      if (url.pathname.endsWith("/findBySystemField")) {
        return manychat(answers.shift() ?? "none", "sub-found");
      }
      if (url.pathname.endsWith("/createSubscriber")) {
        return manychat(create, "sub-new");
      }
      return manychat(tag, "tagged");
    },
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const path = new URL(req.url).pathname;
    if (path === "/rest/v1/leads" && req.method === "HEAD") {
      const res = await http.fetch(
        new Request(req.url, { headers: req.headers }),
      );
      const rows = (await res.json()) as Array<Row>;
      return new Response(null, {
        status: 200,
        headers: { "content-range": `*/${rows.length}` },
      });
    }
    if (path === "/rest/v1/leads" && req.method === "GET" && fail.read) {
      await http.fetch(req);
      return Response.json(
        { message: "read failed", code: "XX000" },
        { status: 400 },
      );
    }
    if (path === "/rest/v1/leads" && req.method === "PATCH" && fail.update) {
      await http.fetch(req);
      return Response.json(
        { message: "update refused", code: "XX000" },
        { status: 409 },
      );
    }
    if (path === "/rest/v1/leads" && req.method === "PATCH") {
      const id = new URL(req.url).searchParams.get("id")?.slice(3);
      const patch = (await req.clone().json()) as Row;
      Object.assign(leadRows.find((l) => l.id === id) ?? {}, patch);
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
