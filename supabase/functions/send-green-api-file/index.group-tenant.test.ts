// A file send names a group: the group must belong to the send's tenant, or
// nothing is sent.
import { assertEquals } from "jsr:@std/assert@1";

import {
  CLIENT,
  GROUP,
  OTHER_TENANT,
  send,
  TENANT,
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

Deno.test("send-green-api-file refuses a group of another tenant", async () => {
  const run = await send(userSend(groupOf(OTHER_TENANT)), {
    fields: { tenantId: TENANT, groupId: GROUP },
  });
  assertEquals(run.status, 400);
  assertEquals(run.body, { error: "contact_not_found" });
  assertEquals(sentToGreen(run.calls), false);
});

Deno.test(
  "send-green-api-file refuses a group outside the client's tenant",
  async () => {
    const run = await send(
      userSend(
        rest("GET", "clients", [{ tenant_id: TENANT }]),
        groupOf(OTHER_TENANT),
      ),
      { fields: { clientId: CLIENT, groupId: GROUP } },
    );
    assertEquals(run.status, 400);
    assertEquals(sentToGreen(run.calls), false);
  },
);

Deno.test(
  "send-green-api-file refuses a missing group instead of a phone send",
  async () => {
    const run = await send(userSend(rest("GET", "whatsapp_groups", [])), {
      fields: { tenantId: TENANT, groupId: GROUP, phoneNumber: "0501234567" },
    });
    assertEquals(run.status, 400);
    assertEquals(sentToGreen(run.calls), false);
  },
);

Deno.test("send-green-api-file sends to the tenant's own group", async () => {
  const run = await send(userSend(groupOf(TENANT)), {
    fields: { tenantId: TENANT, groupId: GROUP },
  });
  assertEquals(run.status, 200);
  assertEquals(sentToGreen(run.calls), true);
});
