// Supabase rows and a fake Graph API for index.test.ts.

export const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

/** Bearer token → user id. */
export const users: Record<string, string> = {
  member: "33333333-3333-4333-8333-333333333333",
  outsider: "44444444-4444-4444-8444-444444444444",
  admin: "55555555-5555-4555-8555-555555555555",
};

/** Integration name → id. */
export const ids: Record<string, string> = {
  own: "a0000000-0000-4000-8000-000000000001",
  shared: "a0000000-0000-4000-8000-000000000002",
  "src-shared": "a0000000-0000-4000-8000-000000000003",
  "not-shared": "a0000000-0000-4000-8000-000000000004",
  "src-private": "a0000000-0000-4000-8000-000000000005",
  "inactive-src": "a0000000-0000-4000-8000-000000000006",
  "src-off": "a0000000-0000-4000-8000-000000000007",
  "no-key": "a0000000-0000-4000-8000-000000000008",
  missing: "a0000000-0000-4000-8000-000000000009",
};

/** One integration row. */
function row(
  name: string,
  tenant: string,
  key: string | null,
  from?: string,
  active = true,
) {
  return {
    id: ids[name],
    tenant_id: tenant,
    api_key: key,
    is_active: active,
    shared_from_integration_id: from ? ids[from] : null,
  };
}

/** The tables the handler reads. */
export function rows() {
  return {
    tenant_users: [{ tenant_id: TENANT, user_id: users.member }],
    tenant_integrations: [
      row("own", TENANT, "own-tok"),
      row("shared", TENANT, null, "src-shared"),
      row("src-shared", OTHER, "src-tok"),
      row("not-shared", TENANT, null, "src-private"),
      row("src-private", OTHER, "private-tok"),
      row("inactive-src", TENANT, null, "src-off"),
      row("src-off", OTHER, "off-tok", undefined, false),
      row("no-key", TENANT, null),
    ],
  };
}

/** A Graph API that knows two pages; `tokens` lists the token of each call. */
export function graphFake() {
  const tokens: Array<string> = [];
  /** Answers one Graph request. */
  function serve(url: URL) {
    const token = url.searchParams.get("access_token") ?? "";
    tokens.push(token);
    if (token === "bad") {
      return Response.json({ error: { code: 190 } }, { status: 400 });
    }
    if (url.pathname.endsWith("/me/accounts")) {
      return Response.json({
        data: [
          { id: "p1", name: "One", access_token: "page-tok-p1" },
          { id: "p2", name: "Two" },
        ],
      });
    }
    if (url.pathname.endsWith("/leadgen_forms")) {
      const questions = [
        { key: "full_name", label: "Name", type: "FULL_NAME" },
      ];
      return Response.json({
        data: [{ id: "f1", name: "F", status: "ACTIVE", questions }],
      });
    }
    return Response.json({
      access_token: `page-tok-${url.pathname.split("/").pop()}`,
    });
  }
  return { serve, tokens };
}
