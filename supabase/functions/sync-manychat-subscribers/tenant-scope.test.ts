// The sync takes subscriber ids only from chat messages of the tenant and of
// the tenants owning its clients (shared agencies), never from another
// tenant's messages.
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { handleRequest } from "./handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OWNER = "22222222-2222-4222-8222-222222222222";
const STRANGER = "99999999-9999-4999-8999-999999999999";
const USER = "33333333-3333-4333-8333-333333333333";

/** A sync of TENANT whose only message comes from `messageTenant`. */
function world(messageTenant: string, clientTenant = TENANT): Scenario {
  return {
    name: messageTenant,
    auth: "Bearer good",
    body: { tenantId: TENANT },
    users: { good: USER },
    data: {
      "GET tenant_users": [{ tenant_id: TENANT }],
      "GET agencies": [{ id: "ag-1" }],
      "GET clients": [
        {
          id: "c1",
          phone: "050-123-4567",
          manychat_subscriber_id: null,
          tenant_id: clientTenant,
          agency_id: "ag-1",
          name: "Client",
        },
      ],
      "GET chat_messages": [
        {
          id: "m1",
          raw_provider_data: { subscriber_id: "sub-1", phone: "0501234567" },
          tenant_id: messageTenant,
        },
      ],
    },
    fail: [],
    failUpdates: [],
  };
}

/** The clientsMatched count a sync of the world answers. */
async function clientsMatched(s: Scenario): Promise<number> {
  const saved = globalThis.fetch;
  Deno.env.set("SUPABASE_URL", "http://sb.test");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc-key");
  globalThis.fetch = recordingFetch(() => s, []);
  try {
    const res = await handleRequest(
      new Request("http://fn.test/", {
        method: "POST",
        headers: { Authorization: s.auth ?? "" },
        body: JSON.stringify(s.body),
      }),
    );
    return (await res.json()).clientsMatched;
  } finally {
    globalThis.fetch = saved;
  }
}

Deno.test("subscriber ids come only from tenants in scope", async (t) => {
  await t.step("the tenant's own messages are used", async () => {
    assertEquals(await clientsMatched(world(TENANT)), 1);
  });
  await t.step("a shared-agency client's owner messages are used", async () => {
    assertEquals(await clientsMatched(world(OWNER, OWNER)), 1);
  });
  await t.step("another tenant's messages are not", async () => {
    assertEquals(await clientsMatched(world(STRANGER)), 0);
  });
});
