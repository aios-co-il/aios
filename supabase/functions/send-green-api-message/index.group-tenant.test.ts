// A send names a group: the group must belong to the send's tenant, or
// nothing is sent.
import { assertEquals } from "jsr:@std/assert@1";

import {
  GROUP,
  send,
  SERVICE_KEY,
  TENANT,
  USER,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  type Call,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

/** The group lookup, answering a tenant-filtered read only for `owner`. */
function groupOf(owner: string) {
  return rest("GET", "whatsapp_groups", (call: Call) =>
    !call.url.includes("tenant_id=eq.") ||
    call.url.includes(`tenant_id=eq.${owner}`)
      ? [{ tenant_id: owner, group_chat_id: "120363@g.us" }]
      : [],
  );
}

/** Whether any request reached Green API. */
function sentToGreen(calls: Array<Call>): boolean {
  return calls.some((call) => call.url.includes("api.green-api.com"));
}

/** A service call naming the tenant and the group. */
const SERVICE_GROUP_SEND = {
  auth: `Bearer ${SERVICE_KEY}`,
  body: { tenantId: TENANT, groupId: GROUP, senderUserId: USER, message: "x" },
};

Deno.test(
  "send-green-api-message refuses a group of another tenant",
  async () => {
    const run = await send(
      userSend(groupOf("other-tenant")),
      SERVICE_GROUP_SEND,
    );
    assertEquals(run.status, 400);
    assertEquals(run.body, { error: "contact_not_found" });
    assertEquals(sentToGreen(run.calls), false);
  },
);

Deno.test(
  "send-green-api-message refuses a group that does not exist",
  async () => {
    const run = await send(userSend(rest("GET", "whatsapp_groups", [])), {
      body: { tenantId: TENANT, groupId: GROUP, message: "x" },
    });
    assertEquals(run.status, 400);
    assertEquals(sentToGreen(run.calls), false);
  },
);

Deno.test(
  "send-green-api-message sends to its own tenant's group",
  async () => {
    const run = await send(userSend(groupOf(TENANT)), SERVICE_GROUP_SEND);
    assertEquals(run.status, 200);
    assertEquals(sentToGreen(run.calls), true);
  },
);
