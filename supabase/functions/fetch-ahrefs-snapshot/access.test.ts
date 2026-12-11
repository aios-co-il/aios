import { assertEquals } from "jsr:@std/assert@1";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const MEMBER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OUTSIDER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const tables = {
  clients: [
    {
      id: "client-1",
      name: "Client",
      website: "https://example.co.il",
      ahrefs_domain: null,
      agency_id: "agency-1",
      tenant_id: TENANT,
    },
  ],
  tenant_users: [{ tenant_id: TENANT, user_id: MEMBER, role: "member" }],
  crm_tables: [],
  ahrefs_reports: [],
};

/** Status, answer and whether Ahrefs was reached, for one signed-in caller. */
async function snapshotAs(token: string) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: structuredClone(tables),
    users: { "member-jwt": MEMBER, "outsider-jwt": OUTSIDER },
    rpc: { is_super_admin: () => false },
    other: () => Response.json({ error: "unexpected" }, { status: 404 }),
  });
  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        SUPABASE_ANON_KEY: "anon-key",
        AHREFS_API_KEY: "ahrefs-key",
      },
      fetch: http.fetch,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(
        new Request(SUPABASE_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ clientId: "client-1", tracked_only: true }),
        }),
      );
    },
  );
  const reachedAhrefs = http.calls.some(
    (c) => c.url.hostname === "api.ahrefs.com",
  );
  const writes = http.calls.filter(
    (c) => c.method !== "GET" && !c.url.pathname.includes("/rpc/"),
  ).length;
  return { status: res.status, reachedAhrefs, writes };
}

Deno.test({
  name: "fetch-ahrefs-snapshot refuses a user outside the client's tenant",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    assertEquals(await snapshotAs("outsider-jwt"), {
      status: 403,
      reachedAhrefs: false,
      writes: 0,
    });
    const member = await snapshotAs("member-jwt");
    assertEquals([member.status !== 403, member.reachedAhrefs], [true, true]);
  },
});
