import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { checkTriggerCaller } from "./caller-auth.ts";

const SUPABASE_URL = "https://trigger.test";
const SERVICE_KEY = "service-role-key";

Deno.test({
  name: "a member's event is allowed but does not count as one of our functions'",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    assertEquals(await isServiceCaller(SERVICE_KEY), true);
    assertEquals(await isServiceCaller("member-token"), false);
  },
});

/** checkTriggerCaller's `isServiceCaller` for this bearer token; undefined when refused. */
async function isServiceCaller(token: string): Promise<boolean | undefined> {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "member-token": "user-1" },
    rpc: { user_is_tenant_member: () => true },
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  };
  const check = await withRuntime({ env, fetch: http.fetch }, () =>
    checkTriggerCaller(
      createClient(SUPABASE_URL, SERVICE_KEY),
      new Request(SUPABASE_URL, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      { trigger_type: "lead_created", tenant_id: "org-1" },
      SERVICE_KEY,
    ),
  );
  return check.response ? undefined : check.isServiceCaller;
}
