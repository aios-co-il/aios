import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { graphFake, ids, rows, TENANT, users } from "./index.test-fixture.ts";

const SUPABASE_URL = "https://fb-forms-test.supabase.co";
const env = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "test-anon",
  SUPABASE_SERVICE_ROLE_KEY: "test-service",
};

/** Runs the real handler with this body and bearer token. */
async function call(body: Record<string, unknown>, bearer = "member") {
  const fb = graphFake();
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users,
    tables: rows(),
    rpc: {
      is_super_admin: ({ _user_id }) => _user_id === users.admin,
      tenant_can_use_integration: ({ p_tenant_id, p_integration_id }) =>
        p_tenant_id === TENANT && p_integration_id === ids["src-shared"],
    },
    other: fb.serve,
  });
  return await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const res = await handle(
      new Request(`${SUPABASE_URL}/functions/v1/get-facebook-forms`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${bearer}`,
        },
        body: JSON.stringify(body),
      }),
    );
    return { status: res.status, body: await res.json(), graph: fb.tokens };
  });
}

Deno.test({
  name: "get-facebook-forms",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("a sent access_token works as before", async () => {
      assertEquals((await call({})).status, 400);
      const pages = await call({ access_token: "user-tok" });
      assertEquals(pages.body.pages, [
        { id: "p1", name: "One", access_token: "page-tok-p1" },
        { id: "p2", name: "Two" },
      ]);
      const forms = await call({
        access_token: "user-tok",
        page_id: "p1",
        page_access_token: "pt",
      });
      assertEquals(forms.graph, ["pt"]);
      assertEquals(forms.body.forms[0].fields, [
        { key: "full_name", label: "Name", type: "FULL_NAME" },
      ]);
      assertEquals((await call({ access_token: "bad" })).status, 400);
    });

    await t.step("integration_id reads the token on the server", async () => {
      const own = await call({ integration_id: ids["own"] });
      assertEquals(own.body.pages, [
        { id: "p1", name: "One", has_token: true },
        { id: "p2", name: "Two", has_token: false },
      ]);
      const shared = await call({
        integration_id: ids["shared"],
        page_id: "p1",
      });
      assertEquals(shared.status, 200);
      assertEquals(shared.graph, ["src-tok", "page-tok-p1"]);
      assertEquals(JSON.stringify(shared.body).includes("tok"), false);
    });

    await t.step("integration_id is refused outside the tenant", async () => {
      assertEquals(
        (await call({ integration_id: ids["own"] }, "outsider")).status,
        403,
      );
      assertEquals(
        (await call({ integration_id: ids["own"] }, "nobody")).status,
        401,
      );
      assertEquals(
        (await call({ integration_id: ids["missing"] })).status,
        404,
      );
      assertEquals(
        (await call({ integration_id: ids["not-shared"] })).status,
        403,
      );
      assertEquals(
        (await call({ integration_id: ids["not-shared"] }, "admin")).status,
        200,
      );
    });

    await t.step("an inactive or empty source means no token", async () => {
      for (const name of ["inactive-src", "no-key"]) {
        const res = await call({ integration_id: ids[name] });
        assertEquals(res.body, { no_token: true, pages: [], forms: [] });
        assertEquals(res.graph, []);
      }
    });
  },
});
