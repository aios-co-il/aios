// Group target resolution must respect a trusted tenant id from the body.
import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import { resolveTarget } from "./resolve-target.ts";

const SUPABASE_URL = "http://db.test";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const GROUP = "77777777-7777-4777-8777-777777777777";
const USER = "33333333-3333-4333-8333-333333333333";
const GROUP_CHAT = "120363416882903532@g.us";

/** A Supabase client that reads `tables` through the fake REST handler. */
function dbFor(tables: Record<string, Array<Record<string, unknown>>>) {
  const http = fakeSupabaseHttp({ supabaseUrl: SUPABASE_URL, tables });
  return createClient(SUPABASE_URL, "anon-key", {
    global: { fetch: http.fetch },
    auth: { persistSession: false },
  });
}

Deno.test(
  "resolveTarget does not resolve a group row outside the named tenant",
  async () => {
    const target = await resolveTarget(
      dbFor({
        whatsapp_groups: [
          { id: GROUP, tenant_id: OTHER_TENANT, group_chat_id: GROUP_CHAT },
        ],
      }),
      { tenantId: TENANT, groupId: GROUP },
      USER,
    );
    assertEquals(target, { tenantId: TENANT, groupChatId: undefined });
  },
);

Deno.test(
  "resolveTarget resolves a group chat id inside the named tenant",
  async () => {
    const target = await resolveTarget(
      dbFor({
        whatsapp_groups: [
          { id: GROUP, tenant_id: TENANT, group_chat_id: GROUP_CHAT },
        ],
      }),
      { tenantId: TENANT, groupId: GROUP },
      USER,
    );
    assertEquals(target, { tenantId: TENANT, groupChatId: GROUP_CHAT });
  },
);
