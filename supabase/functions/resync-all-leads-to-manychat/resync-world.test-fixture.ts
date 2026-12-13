/**
 * One seeded world for the resync-all-leads-to-manychat characterization
 * test: the caller, the tenant's ManyChat integration and leads (Israeli and
 * international phones), and what every ManyChat call answers: system and
 * custom field lookups, creates, field writes and tags, with rate limits,
 * errors, non JSON and thrown requests. Lead writes stick, as in the database.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

const PHONES = [
  "050-123 4567",
  "+972 52 765 4321",
  "0541112222",
  "+44 20 7946 0958",
  "0049 30 1234567",
  "12125550100",
  "abc",
];
const LOOKUPS = ["found", "none", "none", "none", "429", "html", "error"];
const CREATE = ["ok", "ok", "exists", "already", "fail", "html"];

function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.85 ? TENANT : OTHER,
    contact_name: pick(rnd, [null, "", "Dana", "Dana Cohen Levi"]),
    company_name: pick(rnd, [null, "Acme"]),
    phone: rnd() < 0.15 ? null : pick(rnd, PHONES),
    email: pick(rnd, [null, "dana@acme.co.il"]),
    manychat_subscriber_id:
      rnd() < 0.25 ? pick(rnd, ["mc-1", "SYNC_CONFLICT"]) : null,
  }));
}

function integration(rnd: () => number): Array<Row> {
  const roll = rnd();
  if (roll < 0.06) {
    return [];
  }
  const settings = pick(rnd, [null, {}, { phone_number_field_id: 77 }]);
  return [
    {
      tenant_id: TENANT,
      integration_type: "manychat",
      api_key: "mc-key",
      is_active: roll > 0.12,
      settings,
    },
  ];
}

/** A ManyChat answer of one kind. */
function manychat(kind: string, data: unknown): Response {
  switch (kind) {
    case "throw":
      throw new TypeError("network down");
    case "html":
      return new Response("<html>busy</html>", { status: 502 });
    case "429":
      return new Response("slow down", { status: 429 });
    case "found":
    case "ok":
      return Response.json({ status: "success", data });
    case "exists":
      return Response.json({
        status: "error",
        message: "Subscriber Already Exists",
      });
    case "already":
      return Response.json({ status: "error", message: "Already opted out" });
    default:
      return Response.json(
        { status: "error", message: "bad" },
        { status: 400 },
      );
  }
}

/** Applies a PATCH to the seeded rows its eq filters select. */
function applyPatch(rows: Array<Row>, url: URL, patch: Row): void {
  const eqs = [...url.searchParams].filter(([, v]) => v.startsWith("eq."));
  for (const row of rows) {
    if (eqs.every(([k, v]) => String(row[k]) === v.slice(3))) {
      Object.assign(row, patch);
    }
  }
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const body: Row = {
    tenantId:
      roll < 0.04 ? undefined : pick(rnd, [TENANT, TENANT, TENANT, OTHER]),
    tagId: pick(rnd, [undefined, 42]),
    resetFirst: rnd() < 0.15,
    delayMs: pick(rnd, [undefined, 0, 250]),
  };
  const auth =
    roll > 0.97 ? null : roll > 0.94 ? "Bearer bad" : "Bearer user-token";
  const answers = Array.from({ length: 30 }, () =>
    rnd() < 0.02 ? "throw" : pick(rnd, LOOKUPS),
  );
  const fields = pick(rnd, ["found", "found", "other", "html"]);
  const create = pick(rnd, CREATE);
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
    failing: rnd() < 0.04 ? { leads: "read failed" } : {},
    other: (url) => {
      const op = url.pathname.split("/").pop();
      if (op === "getCustomFields") {
        const name = fields === "found" ? "Phone_Number" : "email";
        return manychat(fields, [{ name: "x" }, { id: 55, name }]);
      }
      if (op === "createSubscriber") {
        return manychat(create, { id: "sub-new" });
      }
      const kind = answers.shift() ?? "none";
      return manychat(kind, {
        id: op === "findByCustomField" ? 9 : "sub-found",
      });
    },
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.pathname === "/rest/v1/leads" && req.method === "HEAD") {
      const res = await http.fetch(
        new Request(req.url, { headers: req.headers }),
      );
      const rows = (await res.json()) as Array<Row>;
      return new Response(null, {
        status: 200,
        headers: { "content-range": `*/${rows.length}` },
      });
    }
    if (url.pathname === "/rest/v1/leads" && req.method === "PATCH") {
      applyPatch(leadRows, url, (await req.clone().json()) as Row);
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
