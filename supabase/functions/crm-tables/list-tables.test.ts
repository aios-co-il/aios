import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { createHandler } from "./request.ts";

Deno.test(
  "a caller without a resolved tenant is refused before any table or agency read",
  async (t) => {
    const db = fakeSupabaseHttp({
      supabaseUrl: "https://crm.test",
      users: { "user-token": "user-1" },
      rpc: { get_user_tenant_id: () => null },
    });

    await withRuntime({ env: {}, fetch: db.fetch }, async () => {
      const user = createClient("https://crm.test", "test-key", {
        global: { headers: { Authorization: "Bearer user-token" } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const handler = createHandler({
        userClient: () => user,
        adminClient: () => user,
      });
      for (const sample of [
        { query: "", status: 400, error: "Missing tenant_id parameter" },
        { query: "?tenant_id=missing", status: 404, error: "No tenant found" },
      ]) {
        await t.step(sample.error, async () => {
          const response = await handler(
            new Request(
              `https://crm.test/functions/v1/crm-tables${sample.query}`,
            ),
          );

          assertEquals(response.status, sample.status);
          assertEquals(await response.json(), { error: sample.error });
        });
      }

      assertEquals(
        db.calls.filter(
          (call) =>
            call.url.pathname.startsWith("/rest/v1/") &&
            !call.url.pathname.includes("/rpc/") &&
            !call.url.pathname.endsWith("/tenant_users"),
        ).length,
        0,
      );
    });
  },
);

Deno.test(
  "missing tenant parameter still uses a resolved default tenant",
  async () => {
    const db = fakeSupabaseHttp({
      supabaseUrl: "https://crm.test",
      users: { "user-token": "user-1" },
      rpc: { get_user_tenant_id: () => "default-tenant" },
    });

    await withRuntime({ env: {}, fetch: db.fetch }, async () => {
      const user = createClient("https://crm.test", "test-key", {
        global: { headers: { Authorization: "Bearer user-token" } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const handler = createHandler({
        userClient: () => user,
        adminClient: () => user,
      });
      const response = await handler(
        new Request("https://crm.test/functions/v1/crm-tables"),
      );

      assertEquals(response.status, 200);
      assertEquals(await response.json(), []);
      const ownRead = db.calls.find((call) =>
        call.url.pathname.endsWith("/crm_tables"),
      );
      assertEquals(
        ownRead?.url.searchParams.get("tenant_id"),
        "eq.default-tenant",
      );
    });
  },
);
