import { assert, assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://fake.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const LIST = "44444444-4444-4444-8444-444444444444";

/** The answer to an import into LIST, owned by `owner`, and every request made. */
async function importInto(owner: string, token: string) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      tenant_users: [{ tenant_id: TENANT, user_id: USER }],
      broadcast_lists: [{ id: LIST, tenant_id: owner, member_count: 3 }],
    },
    rpc: { is_super_admin: () => false, broadcast_list_add_members: () => 1 },
    other: () => Response.json({ values: [["Phone"], ["0501234567"]] }),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    GOOGLE_API_KEY: "google-key",
  };
  return await withRuntime({ env, fetch: http.fetch }, async () => {
    const handler = await servedHandler(new URL("./index.ts", import.meta.url));
    const res = await handler(
      new Request("https://fn.local/", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          listId: LIST,
          tenantId: TENANT,
          sheetId: "sheet-1",
          fieldMap: { Phone: "phone" },
        }),
      }),
    );
    return { status: res.status, body: await res.json(), calls: http.calls };
  });
}

for (const token of ["user-token", "service-key"]) {
  Deno.test(
    `import-broadcast-list-sheet does not touch another tenant's list (${token})`,
    async () => {
      const run = await importInto(OTHER, token);

      assertEquals(run.status, 404);
      assertEquals(run.body, { error: "list_not_found" });
      assert(
        !run.calls.some(
          (c) => c.method !== "GET" && c.url.pathname.includes("broadcast"),
        ),
      );
    },
  );

  Deno.test(
    `import-broadcast-list-sheet imports into the tenant's own list (${token})`,
    async () => {
      const run = await importInto(TENANT, token);

      assertEquals(run.status, 200);
      assertEquals(run.body, {
        success: true,
        parsed: 1,
        inserted: 1,
        total: 3,
      });
    },
  );
}
