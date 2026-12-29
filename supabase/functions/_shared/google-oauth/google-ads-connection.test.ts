import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import type { Database } from "../database.types.ts";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";
import { googleAdsCustomerCredentials } from "./google-ads-connection.ts";

const URL_BASE = "https://google-ads-connection-test.supabase.co";

/** An active Google Ads connection of tenant t1. */
function connection(id: string, settings: Record<string, unknown> = {}) {
  return {
    id,
    tenant_id: "t1",
    integration_type: "google_ads",
    is_active: true,
    settings: { refresh_token: `refresh-${id}`, ...settings },
  };
}

/** A report table of customer 123-456-7890. */
function reportTable(settings: Record<string, unknown>, tenantId = "t1") {
  return {
    tenant_id: tenantId,
    integration_type: "google_ads",
    integration_settings: { customer_id: "123-456-7890", ...settings },
  };
}

/** Reads the credentials of customer 1234567890 for tenant t1. */
async function read(
  connections: Array<Record<string, unknown>>,
  reportTables: Array<Record<string, unknown>>,
  failing?: Record<string, string>,
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: URL_BASE,
    tables: { tenant_integrations: connections, crm_tables: reportTables },
    rpc: { google_integration_tokens: () => [] },
    failing,
  });
  const db = createClient<Database>(URL_BASE, "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: http.fetch },
  });
  const credentials = await googleAdsCustomerCredentials(
    db,
    ["t1"],
    "1234567890",
  );
  return { credentials, calls: http.calls };
}

describe("googleAdsCustomerCredentials", () => {
  it("takes the manager from the customer's last synced report table", async () => {
    const { credentials, calls } = await read(
      [connection("a")],
      [
        reportTable({ manager_id: "111-111-1111" }, "another-tenant"),
        reportTable({ manager_id: "222-333-4444" }),
      ],
    );

    assertEquals(credentials, {
      refreshToken: "refresh-a",
      loginCustomerId: "2223334444",
    });
    const tableRead = calls.find((c) => c.url.pathname.endsWith("/crm_tables"));
    assertEquals(
      tableRead?.url.searchParams.get("order"),
      "last_sync_at.desc.nullslast",
    );
  });

  it("uses the connection the report table pins when the tenant has two", async () => {
    const { credentials } = await read(
      [connection("a"), connection("b")],
      [reportTable({ manager_id: "2223334444", integrationId: "b" })],
    );

    assertEquals(credentials?.refreshToken, "refresh-b");
  });

  it("ignores a pinned connection outside the caller's tenants", async () => {
    const { credentials } = await read(
      [
        connection("a"),
        { ...connection("foreign"), tenant_id: "another-tenant" },
      ],
      [reportTable({ integrationId: "foreign" })],
    );

    assertEquals(credentials?.refreshToken, "refresh-a");
  });

  it("skips a table that Make fills", async () => {
    const { credentials } = await read(
      [connection("a")],
      [
        reportTable({ data_source: "make_api" }),
        reportTable({ manager_id: "2223334444" }),
      ],
    );

    assertEquals(credentials?.loginCustomerId, "2223334444");
  });

  it("falls back to the connection's own manager, then to none", async () => {
    const own = await read([connection("a", { mcc_id: "999-888-7777" })], []);
    const direct = await read([connection("a")], [reportTable({})]);

    assertEquals(own.credentials?.loginCustomerId, "9998887777");
    assertEquals(direct.credentials?.loginCustomerId, undefined);
  });

  it("answers null without a connection and throws on a failed read", async () => {
    assertEquals((await read([], [])).credentials, null);

    for (const table of ["tenant_integrations", "crm_tables"]) {
      await assertRejects(
        () => read([connection("a")], [], { [table]: "timeout" }),
        Error,
        `${table}: timeout`,
      );
    }
  });
});
