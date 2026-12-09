import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeSendMessage } from "./send-message.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const contactId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

Deno.test(
  "send_message uses resolved tenant, handler recipient fields, and verified actor",
  async () => {
    for (const contact_type of ["client", "lead"]) {
      if (contact_type !== "client" && contact_type !== "lead") {
        throw new Error("unexpected contact");
      }
      const f = executorClient(
        [
          {
            phone: "0501234567",
            name: "client",
            company_name: "lead",
            tenant_id: "t1",
          },
          {},
        ],
        200,
        { actorUserId: "actor" },
      );
      await executeSendMessage(
        { contact_type, contact_id: contactId, message_text: "hello" },
        f.context,
      );
      assertEquals(
        new URL(f.calls[1].url).pathname,
        "/functions/v1/send-green-api-message",
      );
      assertEquals(f.calls[1].body, {
        phoneNumber: "0501234567",
        message: "hello",
        tenantId: "t1",
        senderUserId: "actor",
        ...(contact_type === "client"
          ? { clientId: contactId }
          : { leadId: contactId }),
      });
    }
  },
);

Deno.test("missing scoped contact performs no send", async () => {
  const f = executorClient([null]);
  await executeSendMessage(
    { contact_type: "client", contact_id: contactId, message_text: "hello" },
    f.context,
  );
  assertEquals(f.calls.length, 1);
});

Deno.test("send_message retains the raw HTTP error", async () => {
  const f = executorClient([
    { phone: "0501234567", tenant_id: "t1" },
    new Response("denied", { status: 403 }),
  ]);
  await assertRejects(
    () =>
      executeSendMessage(
        {
          contact_type: "client",
          contact_id: contactId,
          message_text: "hello",
        },
        f.context,
      ),
    Error,
    "denied",
  );
});

Deno.test(
  "shared contacts require membership before invoking a sender",
  async () => {
    const { f, tenant } = sharedContactFixture(false);
    const result = await executeSendMessage(
      { contact_type: "client", contact_id: contactId, message_text: "hello" },
      f.context,
    );
    assertEquals(result, {
      success: false,
      error: "shared_tenant_send_not_authorized",
    });
    assertEquals(
      f.calls.some((call) => call.url.includes("/functions/v1/")),
      false,
    );
    const membership = f.calls.find((call) =>
      new URL(call.url).pathname.endsWith("/tenant_users"),
    );
    if (!membership) {
      throw new Error("Missing membership lookup");
    }
    assertEquals(
      new URL(membership.url).searchParams.get("tenant_id"),
      "eq." + tenant,
    );
  },
);

Deno.test(
  "membership permits a shared-contact send without expanding endpoint policy",
  async () => {
    const { f, tenant } = sharedContactFixture(true);
    const result = await executeSendMessage(
      { contact_type: "client", contact_id: contactId, message_text: "hello" },
      f.context,
    );
    const sent = f.calls.find(
      (call) =>
        new URL(call.url).pathname === "/functions/v1/send-green-api-message",
    );
    if (!sent) {
      throw new Error("Missing send invocation");
    }
    assertEquals(sent.body, {
      phoneNumber: "0501234567",
      message: "hello",
      tenantId: tenant,
      senderUserId: f.context.actorUserId,
      clientId: contactId,
    });
    assertEquals("sent_to" in result, true);
  },
);

/** Route parallel access lookups by endpoint, independent of SDK scheduling. */
function sharedContactFixture(member: boolean) {
  const tenant = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const actor = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const f = executorClient(
    [],
    200,
    { actorUserId: actor, accessibleTenantIds: ["t1", tenant] },
    undefined,
    (url) => {
      if (url.pathname === "/rest/v1/clients") {
        return { phone: "0501234567", name: "Contact", tenant_id: tenant };
      }
      if (url.pathname === "/rest/v1/tenant_users") {
        return member ? [{ user_id: actor }] : [];
      }
      if (url.pathname === "/rest/v1/rpc/is_super_admin") {
        return false;
      }
      if (url.pathname === "/functions/v1/send-green-api-message") {
        return {};
      }
      throw new Error(`Unexpected shared-contact request: ${url.pathname}`);
    },
  );
  return { f, tenant };
}

Deno.test(
  "send_message to a group sends its groupId, not a phone",
  async () => {
    const f = executorClient(
      [{ id: contactId, group_name: "ביברטק", tenant_id: "t1" }, {}],
      200,
      { actorUserId: "actor" },
    );
    const result = await executeSendMessage(
      { contact_type: "group", contact_id: contactId, message_text: "עדכון" },
      f.context,
    );
    assertEquals(
      new URL(f.calls[0].url).searchParams.get("is_blocked"),
      "eq.false",
    );
    assertEquals(
      new URL(f.calls[1].url).pathname,
      "/functions/v1/send-green-api-message",
    );
    assertEquals(f.calls[1].body, {
      groupId: contactId,
      message: "עדכון",
      tenantId: "t1",
      senderUserId: "actor",
    });
    assertEquals(result, { sent_to: "ביברטק", group_id: contactId });
  },
);

Deno.test(
  "send_message refuses a group that is missing or blocked",
  async () => {
    const f = executorClient([null]);
    const result = await executeSendMessage(
      { contact_type: "group", contact_id: contactId, message_text: "hello" },
      f.context,
    );
    assertEquals(result.success, false);
    assertEquals(f.calls.length, 1);
  },
);

Deno.test("send_message to a phone uses the caller's tenant", async () => {
  const f = executorClient([{}], 200, { actorUserId: "actor" });
  const result = await executeSendMessage(
    { contact_type: "phone", contact_id: "050-123-4567", message_text: "hi" },
    f.context,
  );
  assertEquals(f.calls.length, 1);
  assertEquals(f.calls[0].body, {
    phoneNumber: "050-123-4567",
    message: "hi",
    tenantId: "t1",
    senderUserId: "actor",
  });
  assertEquals(result, { sent_to: "050-123-4567", phone: "050-123-4567" });
});

Deno.test(
  "send_message refuses a malformed phone before any call",
  async () => {
    const f = executorClient([]);
    const result = await executeSendMessage(
      { contact_type: "phone", contact_id: "abc", message_text: "hi" },
      f.context,
    );
    assertEquals(result.success, false);
    assertEquals(f.calls.length, 0);
  },
);
