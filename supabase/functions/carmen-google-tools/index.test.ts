import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://gads-tools-test.supabase.co";
const SERVICE_KEY = "test-service";
const TENANT = "22222222-2222-4222-8222-222222222222";

const env = {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-secret",
  GOOGLE_ADS_DEVELOPER_TOKEN: "test-developer",
};

/** One active Google Ads connection of a tenant. */
function connection(tenantId: string, refreshToken: string) {
  return {
    id: `gads-${refreshToken}`,
    tenant_id: tenantId,
    integration_type: "google_ads",
    is_active: true,
    api_key: null,
    settings: { refresh_token: refreshToken, mcc_id: "999-888-7777" },
  };
}

/** The connection as Production stores it: no manager in its settings. */
function plainConnection(id: string, refreshToken = "own-refresh") {
  return {
    ...connection(TENANT, refreshToken),
    id,
    settings: { refresh_token: refreshToken },
  };
}

/** A tenant's report table of customer 123-456-7890. */
function reportTable(tenantId: string, settings: Record<string, unknown>) {
  return {
    tenant_id: tenantId,
    integration_type: "google_ads",
    integration_settings: { customer_id: "1234567890", ...settings },
  };
}

/** Pauses campaign 55 as the service role, over fake Supabase and Google endpoints. */
async function pause(
  integrations: Array<Record<string, unknown>>,
  failing?: Record<string, string>,
  reportTables: Array<Record<string, unknown>> = [],
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: { tenant_integrations: integrations, crm_tables: reportTables },
    rpc: { google_integration_tokens: () => [] },
    failing,
    other: (url) =>
      Response.json(
        url.hostname === "oauth2.googleapis.com"
          ? { access_token: "fresh-access" }
          : { mutateOperationResponses: [{}] },
      ),
  });
  const sentHeaders: Array<Headers> = [];
  const answer = await withRuntime(
    {
      env,
      fetch: (input, init) => {
        const request = new Request(input, init);
        if (request.url.startsWith("https://googleads.googleapis.com/")) {
          sentHeaders.push(request.headers);
        }
        return http.fetch(request);
      },
    },
    async () => {
      const handler = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const response = await handler(
        new Request(`${SUPABASE_URL}/functions/v1/carmen-google-tools`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SERVICE_KEY}` },
          body: JSON.stringify({
            tenant_id: TENANT,
            action: "pause",
            customer_id: "123-456-7890",
            campaign_id: "55",
            confirmed: true,
          }),
        }),
      );
      return { status: response.status, body: await response.json() };
    },
  );
  /** The requests whose URL contains `part`. */
  function callsTo(part: string) {
    return http.calls.filter((call) => call.url.href.includes(part));
  }

  return { ...answer, sentHeaders, callsTo };
}

describe("carmen-google-tools connection", () => {
  it("signs in with the tenant's own connection settings", async () => {
    const run = await pause([
      connection("another-tenant", "foreign-refresh"),
      connection(TENANT, "own-refresh"),
    ]);

    assertEquals(run.status, 200);
    assertEquals(run.body, {
      success: true,
      action: "pause",
      campaign_id: "55",
      status: "PAUSED",
    });
    const [lookup] = run.callsTo("/rest/v1/tenant_integrations");
    assertEquals(lookup.url.searchParams.get("select"), "id,settings");
    assertEquals(lookup.url.searchParams.get("tenant_id"), `in.(${TENANT})`);
    const [refresh] = run.callsTo("oauth2.googleapis.com/token");
    assertEquals(
      new URLSearchParams(String(refresh.body)).get("refresh_token"),
      "own-refresh",
    );
    assertEquals(run.sentHeaders.length, 1);
    assertEquals(
      run.sentHeaders[0].get("authorization"),
      "Bearer fresh-access",
    );
    assertEquals(run.sentHeaders[0].get("login-customer-id"), "9998887777");
  });

  it("names the manager saved on the tenant's own report table", async () => {
    const run = await pause([plainConnection("gads-1")], undefined, [
      reportTable("another-tenant", { manager_id: "111-111-1111" }),
      reportTable(TENANT, { manager_id: "222-333-4444" }),
    ]);

    assertEquals(run.status, 200);
    assertEquals(run.sentHeaders[0].get("login-customer-id"), "2223334444");
  });

  it("names no manager for an account connected directly", async () => {
    const run = await pause([plainConnection("gads-1")], undefined, [
      reportTable("another-tenant", { manager_id: "111-111-1111" }),
      reportTable(TENANT, {}),
    ]);

    assertEquals(run.status, 200);
    assertEquals(run.sentHeaders[0].has("login-customer-id"), false);
  });

  it("reports a failed report table read as a failed lookup", async () => {
    const run = await pause([plainConnection("gads-1")], {
      crm_tables: "statement timeout",
    });

    assertEquals(run.status, 500);
    assertEquals(run.body, { error: "gads_lookup_failed" });
    assertEquals(run.callsTo("googleapis.com"), []);
  });

  it("reports a failed lookup as an error, not as a missing connection", async () => {
    const run = await pause([], {
      tenant_integrations: "column does not exist",
    });

    assertEquals(run.status, 500);
    assertEquals(run.body, { error: "gads_lookup_failed" });
    assertEquals(run.callsTo("googleapis.com"), []);
  });

  it("reports a failed token read the same way", async () => {
    const run = await pause([connection(TENANT, "own-refresh")], {
      google_integration_tokens: "vault is down",
    });

    assertEquals(run.status, 500);
    assertEquals(run.body, { error: "gads_lookup_failed" });
    assertEquals(run.callsTo("googleapis.com"), []);
  });

  it("still says so when the organization has no connection", async () => {
    const run = await pause([connection("another-tenant", "foreign-refresh")]);

    assertEquals(run.status, 400);
    assertEquals(run.body, { error: "gads_not_connected" });
    assertEquals(run.callsTo("googleapis.com"), []);
  });
});
