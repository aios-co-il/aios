import { assertEquals } from "jsr:@std/assert@1";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { invoiceReaderKey } from "./reader-key.ts";

const ORG = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";

/** The key for USER's invoices in ORG, which runs on its own key. */
async function keyFor(caller: "member" | "superAdmin" | "stranger") {
  const rows: Record<string, unknown> = {
    tenant_users: caller === "member" ? [{ user_id: USER }] : [],
    is_super_admin: caller === "superAdmin",
    org_ai_keys: [{ key_source: "org" }],
    tenant_integrations: [{ settings: { openai_api_key: "sk-org" } }],
  };
  return await withRuntime(
    {
      env: {
        SUPABASE_URL: "http://supabase.test",
        SUPABASE_SERVICE_ROLE_KEY: "service",
        OPENAI_API_KEY: "sk-aios",
      },
      fetch: (input, init) => {
        const { pathname } = new URL(new Request(input, init).url);
        return Promise.resolve(
          Response.json(rows[pathname.split("/").at(-1) ?? ""]),
        );
      },
    },
    () => invoiceReaderKey(ORG, USER),
  );
}

Deno.test("only the org's own people spend its key on invoices", async () => {
  assertEquals(await keyFor("member"), "sk-org");
  assertEquals(await keyFor("superAdmin"), "sk-org");
  assertEquals(await keyFor("stranger"), "sk-aios");
});
