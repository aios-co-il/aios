// A service send names a group: it must belong to the send's tenant.
import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const SERVICE_KEY = "service-role-key-of-this-project";
const GATEWAY = "https://whatsappgw-pzpyrrww.manus.space";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const GROUP = "77777777-7777-4777-8777-777777777777";
const LINE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const LINE_ROW = {
  id: LINE,
  tenant_id: TENANT,
  user_id: MEMBER,
  integration_type: "manus_wa",
  is_active: true,
  api_key: "key",
  settings: { instance_id: "inst-1" },
};

/** Runs one service-role group send against the fake DB and gateway. */
async function sendGroup(groupTenant: string) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: [LINE_ROW],
      tenant_users: [{ tenant_id: TENANT, user_id: MEMBER }],
      whatsapp_groups: [
        {
          id: GROUP,
          tenant_id: groupTenant,
          group_chat_id: "120363@g.us",
        },
      ],
    },
    rpc: {
      is_super_admin: () => false,
      tenant_can_use_integration: () => true,
      resolve_send_recipient: () => ({
        recipient_kind: "group",
        client_ids: [],
        lead_id: null,
        group_id: GROUP,
        ambiguous: false,
        sender_staff: true,
      }),
    },
    other: () => Response.json({ success: true, messageId: "m1" }),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  };
  return withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const response = await handle(
      new Request(`${SUPABASE_URL}/functions/v1/send-manus-wa-message`, {
        method: "POST",
        headers: { Authorization: `Bearer ${SERVICE_KEY}` },
        body: JSON.stringify({
          tenantId: TENANT,
          senderUserId: MEMBER,
          integrationId: LINE,
          groupId: GROUP,
          message: "שלום",
        }),
      }),
    );
    return {
      status: response.status,
      body: await response.json(),
      gateway: http.calls.filter((call) => call.url.origin === GATEWAY),
    };
  });
}

Deno.test(
  "send-manus-wa-message refuses a group of another tenant",
  async () => {
    const run = await sendGroup(OTHER_TENANT);
    assertEquals(run.status, 404);
    assertEquals(run.body, { error: "Group chat id not found" });
    assertStrictEquals(run.gateway.length, 0);
  },
);
