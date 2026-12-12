/**
 * One seeded world for the verify-leads-manychat characterization test: the
 * caller, the tenant's ManyChat integration (with or without a saved phone
 * field id) and leads, and what every ManyChat lookup answers (one, several or
 * deleted subscribers, rate limits, errors, non JSON, thrown).
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Row = Record<string, unknown>;

const PHONES = ["050-123 4567", "+972 52 765 4321", "0541112222", "abc", ""];
const LOOKUPS = ["one", "one", "many", "deleted", "none", "429", "html"];
const FIELDS = ["found", "found", "found", "found", "other", "html", "error"];

function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: Math.floor(rnd() * 5) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.85 ? TENANT : OTHER,
    contact_name: pick(rnd, [null, "Dana"]),
    company_name: pick(rnd, [null, "Acme"]),
    phone: rnd() < 0.1 ? null : pick(rnd, PHONES),
    manychat_subscriber_id: pick(rnd, [null, "sub-1", "sub-2", "sub-9"]),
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

/** One findByCustomField answer. */
function lookup(kind: string, rnd: () => number): Response {
  function sub(status?: string) {
    return {
      id: pick(rnd, ["sub-1", "sub-2", 3]),
      status,
      whatsapp_phone: pick(rnd, [undefined, "+972501234567"]),
    };
  }
  switch (kind) {
    case "one":
      return Response.json({
        status: "success",
        data: sub(pick(rnd, [undefined, "active"])),
      });
    case "many":
      return Response.json({
        status: "success",
        data: [{ status: "x" }, sub("deleted"), sub()],
      });
    case "deleted":
      return Response.json({ status: "success", data: [sub("deleted")] });
    case "429":
      return new Response("slow down", { status: 429 });
    case "html":
      return new Response("<html>busy</html>", { status: 502 });
    case "throw":
      throw new TypeError("network down");
    default:
      return Response.json({ status: "success", data: [] });
  }
}

/** One getCustomFields answer. */
function customFields(kind: string): Response {
  if (kind === "html") {
    return new Response("<html/>", { status: 500 });
  }
  if (kind === "error") {
    return Response.json({ status: "error" });
  }
  const name = kind === "found" ? "Phone_Number" : "email";
  return Response.json({
    status: "success",
    data: [{ name: "x" }, { id: 55, name }],
  });
}

/** The seeded world: request parts and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const roll = rnd();
  const body: Row = {
    tenantId:
      roll < 0.04 ? undefined : pick(rnd, [TENANT, TENANT, TENANT, OTHER]),
    limit: pick(rnd, [undefined, 2]),
    autoFix: pick(rnd, [undefined, true, false, 0]),
  };
  const auth =
    roll > 0.97 ? null : roll > 0.94 ? "Bearer bad" : "Bearer user-token";
  const fields = pick(rnd, FIELDS);
  const answers = Array.from({ length: 24 }, () =>
    rnd() < 0.02 ? "throw" : pick(rnd, LOOKUPS),
  );
  const fail = { read: rnd() < 0.05, update: rnd() < 0.15 };
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      tenant_users: [
        { tenant_id: rnd() < 0.9 ? TENANT : OTHER, user_id: USER },
      ],
      tenant_integrations: integration(rnd),
      leads: leads(rnd),
    },
    rpc: { is_super_admin: () => false },
    other: (url) =>
      url.pathname.endsWith("/getCustomFields")
        ? customFields(fields)
        : lookup(answers.shift() ?? "none", rnd),
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const req = new Request(input, init);
    const path = new URL(req.url).pathname;
    const failing =
      path === "/rest/v1/leads" &&
      ((req.method === "GET" && fail.read) ||
        (req.method === "PATCH" && fail.update));
    if (failing) {
      await http.fetch(req);
      return Response.json(
        { message: "refused", code: "XX000" },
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
