// Only the table's organization may sync it with the organization's Facebook
// token, which is read with the service role because a signed-in user may not
// read api_key. A failed token read is its own error.
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const TABLE = "44444444-4444-4444-8444-444444444444";
const BODY = { table_id: TABLE };
const ROWS = {
  crm_tables: [
    {
      id: TABLE,
      tenant_id: TENANT,
      integration_type: "facebook_insights",
      integration_settings: { ad_account_id: "act_1" },
    },
  ],
  tenant_integrations: [
    {
      tenant_id: TENANT,
      integration_type: "facebook",
      is_active: true,
      connection_visibility: "org",
      api_key: "fb-token",
      shared_from_integration_id: null,
    },
  ],
};
const META = {
  rpc: { get_user_tenant_id: () => TENANT },
  other: () => Response.json({ data: [] }),
};

Deno.test(
  "sync-facebook-insights refuses a caller outside the table's tenant, before any write or outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger", ROWS, META);
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(
    `sync-facebook-insights asks Meta with the tenant's token for a ${caller}`,
    async () => {
      const run = await runGated(ENTRY, BODY, caller, ROWS, META);
      assertEquals(run.status, 200);
      const meta = run.calls.filter(
        (call) => call.url.host === "graph.facebook.com",
      );
      assert(meta.length > 0);
      assert(
        meta.every(
          (call) => call.url.searchParams.get("access_token") === "fb-token",
        ),
      );
    },
  );
}

Deno.test(
  "sync-facebook-insights reports a failed token read as its own error",
  async () => {
    const run = await runGated(ENTRY, BODY, "member", ROWS, {
      ...META,
      failing: { tenant_integrations: "db down" },
    });
    assertEquals(run.status, 500);
    assertEquals(run.body, {
      error: "Failed to read the Facebook connection",
    });
  },
);

for (const shared of [true, false]) {
  Deno.test(
    `sync-facebook-insights ${shared ? "borrows" : "refuses"} the token of a source ${shared ? "" : "not "}shared with the tenant`,
    async () => {
      const [own] = ROWS.tenant_integrations;
      const source = {
        ...own,
        id: "55555555-5555-4555-8555-555555555555",
        tenant_id: OTHER_TENANT,
        api_key: "source-token",
      };
      const borrowing = {
        ...own,
        api_key: null,
        shared_from_integration_id: source.id,
      };
      const run = await runGated(
        ENTRY,
        BODY,
        "member",
        { ...ROWS, tenant_integrations: [borrowing, source] },
        {
          ...META,
          rpc: { ...META.rpc, tenant_can_use_integration: () => shared },
        },
      );
      assertEquals(run.status, shared ? 200 : 400);
      assertEquals(
        run.calls.some(
          (call) =>
            call.url.searchParams.get("access_token") === "source-token",
        ),
        shared,
      );
    },
  );
}
