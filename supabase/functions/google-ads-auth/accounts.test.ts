import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./accounts.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://oauth-test.supabase.co";
const USER = "user-1";
const TENANT = "tenant-1";

const env = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  GOOGLE_CLIENT_ID: "client",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_ADS_DEVELOPER_TOKEN: "dev-token",
  PUBLIC_API_URL: null,
  APP_URL: "https://aios.co.il",
};

/** A Google Ads connection row. */
function connection(id: string, tenant: string, extra: object = {}) {
  return {
    id,
    tenant_id: tenant,
    user_id: USER,
    integration_type: "google_ads",
    is_active: true,
    api_key: `token-${id}`,
    settings: {
      refresh_token: `refresh-${id}`,
      expires_at: "2027-01-01T00:00:00Z",
      connected_at: "2026-10-01T00:00:00Z",
      google_email: `${id}@example.com`,
    },
    ...extra,
  };
}

/** own (fresh), agency (expired, refreshes) and shared (expired, refused). */
const tables = {
  tenant_integrations: [
    connection("own", TENANT),
    connection("agency", "tenant-src", {
      user_id: "user-2",
      settings: {
        refresh_token: "refresh-agency",
        expires_at: "2026-01-01T00:00:00Z",
        needs_reauth: true,
      },
    }),
    connection("shared", "tenant-x", {
      user_id: "user-3",
      settings: { refresh_token: "bad", expires_at: "2026-01-01T00:00:00Z" },
    }),
  ],
  agency_tenant_access: [
    { accessing_tenant_id: TENANT, source_tenant_id: "tenant-src" },
  ],
  integration_user_permissions: [{ user_id: USER, integration_id: "shared" }],
};

/** Google's answers: 111 is an MCC, 222 needs it, 333 is its child. */
function google(url: URL, body: unknown): Response {
  if (url.hostname === "oauth2.googleapis.com") {
    const params = new URLSearchParams(String(body ?? ""));
    return params.get("refresh_token") === "bad"
      ? Response.json({ error: "invalid_grant", error_description: "revoked" })
      : Response.json({ access_token: "fresh", expires_in: 3600 });
  }
  if (url.pathname.endsWith(":listAccessibleCustomers")) {
    return Response.json({
      resourceNames: ["customers/111", "customers/222", 5],
    });
  }
  const customer = url.pathname.split("/")[3];
  const query = String((body as { query?: string })?.query ?? "");
  if (query.includes("customer_client")) {
    return Response.json({
      results: [
        { customerClient: { id: 333, descriptiveName: "Child" } },
        { customerClient: { id: 222 } },
        { customerClient: {} },
      ],
    });
  }
  if (customer === "111") {
    return Response.json({
      results: [{ customer: { descriptiveName: "MCC", manager: true } }],
    });
  }
  return new Response("<html>denied</html>", { status: 403 });
}

/** Every request one call makes, in order, with its answer. */
async function call(action: string, opts: { auth?: string } = {}) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { session: USER },
    tables,
    rpc: {
      get_user_tenant_id: () => TENANT,
      google_integration_tokens: () => [],
    },
    other: google,
  });
  const res = await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    return await handle(
      new Request(`${SUPABASE_URL}/functions/v1/google-ads-auth`, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.auth ?? "session"}` },
        body: JSON.stringify({ action }),
      }),
    );
  });
  const calls = http.calls.map((c) => ({
    method: c.method,
    url: `${c.url.hostname}${c.url.pathname}${c.url.search}`,
    body: c.body,
  }));
  return { status: res.status, body: await res.json(), calls };
}

Deno.test({
  name: "google-ads-auth sends the same requests and answers",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-11-25T10:00:00Z"));
    try {
      const result = {
        accounts: await call("get_accounts"),
        status: await call("check_status"),
        refresh: await call("refresh_token"),
        disconnect: await call("disconnect"),
        invalid: await call("nope"),
        unauthorized: await call("check_status", { auth: "nobody" }),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./accounts.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      time.restore();
    }
  },
});
