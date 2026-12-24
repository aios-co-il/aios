import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import { fakeSystemSendDb } from "../_shared/client-card/fake-system-send-db.ts";
import { recordAutomationStepSend } from "./step-client-send.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "11111111-1111-4111-8111-222222222222";
const CLIENT = "22222222-2222-4222-8222-222222222222";
const LEAD = "33333333-3333-4333-8333-333333333333";
const OWNER = "44444444-4444-4444-8444-444444444444";

const lead = { id: LEAD, tenant_id: TENANT, phone: "050-123-4567" };
const leadPayload = { lead_id: LEAD };

/** A follow-up from a gateway line that belongs to the org, not to a user. */
const gatewaySend = {
  tenantId: TENANT,
  chatId: "972501234567@c.us",
  message: "היי, רק מוודאים שראית",
  provider: "manus_wa" as const,
  connectionUserId: null,
  integrationId: "integration-1",
  providerResponse: { messageId: "3EB0" },
  data: leadPayload,
};

Deno.test("a gateway send to a lead is stored in the lead's chat", async () => {
  // The org's client-card logging is off: it does not govern the lead's chat.
  const db = fakeSystemSendDb({ leads: [lead], loggingOn: false });
  assertStrictEquals(
    await recordAutomationStepSend(db, gatewaySend),
    "recorded",
  );
  assertEquals(db.inserts, [
    {
      table: "chat_messages",
      row: {
        tenant_id: TENANT,
        lead_id: LEAD,
        client_id: null,
        group_id: null,
        connection_user_id: null,
        integration_id: "integration-1",
        sent_by_user_id: null,
        message_text: "היי, רק מוודאים שראית",
        direction: "outbound",
        channel: "whatsapp",
        provider: "manus_wa",
        sender_phone: "972501234567",
        raw_provider_data: { messageId: "3EB0", automation: true },
        send_kind: "automation",
      },
    },
  ]);
});

Deno.test("a recipients list that names the lead is stored too", async () => {
  const db = fakeSystemSendDb({ leads: [lead] });
  assertStrictEquals(
    await recordAutomationStepSend(db, {
      ...gatewaySend,
      data: null,
      recipients: [{ type: "contact_lookup", entity: "lead", id: LEAD }],
    }),
    "recorded",
  );
  assertStrictEquals(db.inserts[0].row.lead_id, LEAD);
});

Deno.test(
  "a send that did not reach the org's lead is not stored",
  async () => {
    const staffPhone = { ...gatewaySend, chatId: "972529998877@c.us" };
    const group = { ...gatewaySend, chatId: "120363@g.us" };
    for (const send of [staffPhone, group]) {
      const db = fakeSystemSendDb({ leads: [lead] });
      await recordAutomationStepSend(db, send);
      assertEquals(db.inserts, []);
    }
    const db = fakeSystemSendDb({
      leads: [{ ...lead, tenant_id: OTHER_TENANT }],
    });
    await recordAutomationStepSend(db, gatewaySend);
    assertEquals(db.inserts, []);
  },
);

Deno.test(
  "a Green API send to a lead is left to its webhook echo",
  async () => {
    const db = fakeSystemSendDb({ leads: [lead] });
    await recordAutomationStepSend(db, {
      ...gatewaySend,
      provider: "green_api",
      connectionUserId: OWNER,
    });
    assertEquals(db.inserts, []);
  },
);

Deno.test("a send to a client is stored once, on the client", async () => {
  const db = fakeSystemSendDb({
    leads: [lead],
    clients: [{ ...lead, id: CLIENT }],
  });
  await recordAutomationStepSend(db, {
    ...gatewaySend,
    connectionUserId: OWNER,
    data: { client_id: CLIENT, lead_id: LEAD },
  });
  assertStrictEquals(db.inserts.length, 1);
  assertStrictEquals(db.inserts[0].row.client_id, CLIENT);
});

Deno.test("a failed insert is reported and does not throw", async () => {
  const db = fakeSystemSendDb({
    leads: [lead],
    insertError: { code: "23503" },
  });
  assertStrictEquals(await recordAutomationStepSend(db, gatewaySend), "failed");
});
