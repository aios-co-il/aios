// The table and the organization's Unified connection are read as the caller,
// so row-level security decides who may sync, without the columns a signed-in
// user may not read. The test env has no UNIFIED_API_KEY, the next check.
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const TABLE = "44444444-4444-4444-8444-444444444444";
const BODY = { table_id: TABLE };
const CONNECTION = {
  tenant_id: TENANT,
  integration_type: "unified_ads",
  is_active: true,
  settings: { unified_connection_id: "conn-1" },
};
const ROWS = {
  crm_tables: [{ id: TABLE, tenant_id: TENANT, integration_type: "meta_ads" }],
  tenant_integrations: [CONNECTION],
};

Deno.test("sync-meta-ads-data finds a member's connection", async () => {
  const run = await runGated(ENTRY, BODY, "member", ROWS);
  assertEquals(run.status, 500);
  assertEquals(run.body, { error: "UNIFIED_API_KEY not configured" });
});

Deno.test(
  "sync-meta-ads-data refuses a caller who may not see the table",
  async () => {
    // Row-level security hides the table from another tenant's user.
    const run = await runGated(ENTRY, BODY, "stranger", {
      tenant_integrations: [CONNECTION],
    });
    assertEquals(run.status, 404);
    assert(!wroteOrCalledOut(run.calls));
  },
);

Deno.test(
  "sync-meta-ads-data reports a failed connection read as its own error",
  async () => {
    const run = await runGated(ENTRY, BODY, "member", ROWS, {
      failing: { tenant_integrations: "db down" },
    });
    assertEquals(run.status, 500);
    assertEquals(run.body, { error: "Failed to fetch integration" });
  },
);
