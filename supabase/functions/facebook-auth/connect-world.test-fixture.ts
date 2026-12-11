/** The tenant data and Facebook Graph answers connect.test.ts runs against. */
export const TENANT = "11111111-1111-4111-8111-111111111111";
export const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const OUTSIDER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const CLIENT_TENANT = "33333333-3333-4333-8333-333333333333";
export const APP = "https://app.example.com/t/acme/integrations";

const PAGES = [
  { id: "p1", name: "Page one", access_token: "page-token-1" },
  { id: "p2", name: "Page two", access_token: "page-token-2" },
];

/** A stored OAuth state for this user. */
function oauthState(token: string, userId: string | null) {
  return {
    tenant_id: TENANT,
    setting_key: `facebook_oauth_state_${token}`,
    setting_value: {
      user_id: userId,
      integration_type: "facebook_lead_ads",
      frontend_redirect_uri: APP,
      redirect_uri: "https://app.example.com/cb",
    },
  };
}

export const tables = {
  tenant_settings: [
    oauthState("fresh", "user-new"),
    oauthState("again", USER),
    oauthState("legacy", USER),
  ],
  tenant_users: [
    { tenant_id: TENANT, user_id: USER },
    { tenant_id: OTHER_TENANT, user_id: USER },
  ],
  integration_tenant_access: [
    { integration_id: "int-client", accessing_tenant_id: TENANT },
  ],
  tenant_integrations: [
    {
      id: "int-client",
      tenant_id: CLIENT_TENANT,
      user_id: null,
      integration_type: "facebook_lead_ads",
      api_key: "client-token",
      settings: { pages: PAGES },
    },
    {
      id: "int-own",
      tenant_id: CLIENT_TENANT,
      user_id: OUTSIDER,
      integration_type: "facebook_lead_ads",
      api_key: "owner-token",
      settings: { pages: PAGES },
    },
    {
      id: "int-1",
      tenant_id: TENANT,
      user_id: USER,
      integration_type: "facebook_lead_ads",
      shared_from_integration_id: null,
      api_key: "user-token",
      updated_at: "2026-11-01T00:00:00Z",
      settings: { pages: PAGES, form_mappings: { f1: "a" } },
    },
    {
      id: "int-shared",
      tenant_id: OTHER_TENANT,
      user_id: null,
      integration_type: "facebook_lead_ads",
      shared_from_integration_id: "int-1",
      api_key: "mirror-token",
      settings: { page_id: "old" },
    },
  ],
};

/** Facebook's answers: code "bad" fails, "noperm" lacks permissions, page "bad" fails. */
export function facebook(url: URL): Response {
  const token = url.searchParams.get("access_token") ?? "";
  if (url.pathname === "/v21.0/oauth/access_token") {
    const code = url.searchParams.get("code");
    if (code === "bad") {
      return Response.json({ error: { message: "bad code" } }, { status: 400 });
    }
    const exchange = url.searchParams.get("fb_exchange_token");
    return exchange
      ? Response.json({ access_token: `long-${exchange}`, expires_in: 1000 })
      : Response.json({ access_token: `short-${code}`, expires_in: 100 });
  }
  if (url.pathname === "/v21.0/me/permissions") {
    const granted = token.includes("noperm")
      ? ["pages_show_list"]
      : ["pages_show_list", "pages_manage_metadata"];
    return Response.json({
      data: granted.map((permission) => ({ permission, status: "granted" })),
    });
  }
  if (url.pathname === "/v21.0/me/accounts") {
    if (token === "broken") {
      return Response.json({ error: { message: "expired" } }, { status: 400 });
    }
    return url.searchParams.get("after")
      ? Response.json({ data: [PAGES[1]] })
      : Response.json({
          data: [PAGES[0]],
          paging: {
            next: `${url.origin}${url.pathname}?after=2&access_token=${token}`,
          },
        });
  }
  const page = url.pathname.split("/")[2];
  if (page === "bad") {
    return Response.json({ error: { message: "nope" } }, { status: 400 });
  }
  if (url.pathname.endsWith("/leadgen_forms")) {
    return Response.json({ data: [{ id: "form-1", name: "Form" }] });
  }
  return Response.json({ success: true });
}
