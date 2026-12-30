import { assertEquals } from "jsr:@std/assert@1";

import { type CallFunction, type QueuedSend, sendQueued } from "./send.ts";

const queued: QueuedSend = {
  id: "log-1",
  tenant_id: "tenant-1",
  integration_id: "line-1",
  chat_id: "972501234567",
  content: "שלום",
  files: [],
};

const gatewayLine = {
  integrationType: "manus_wa",
  senderUserId: "david",
  groupId: null,
};

/** A sender stub that answers each call in turn and records what it was asked. */
function senders(
  answers: Array<{ status: number; body: Record<string, unknown> }>,
): {
  call: CallFunction;
  calls: Array<{ name: string; body: Record<string, unknown> }>;
} {
  const calls: Array<{ name: string; body: Record<string, unknown> }> = [];
  return {
    calls,
    call: (name, body) => {
      calls.push({ name, body });
      return Promise.resolve(answers.shift() ?? { status: 500, body: {} });
    },
  };
}

Deno.test("sendQueued", async (t) => {
  await t.step(
    "sends the text from the gateway line in David's name",
    async () => {
      const stub = senders([
        { status: 200, body: { success: true, messageId: "m1" } },
      ]);

      const outcome = await sendQueued(queued, gatewayLine, stub.call);

      assertEquals(outcome, {
        status: "sent",
        providerMessageId: "m1",
        error: null,
      });
      assertEquals(stub.calls, [
        {
          name: "send-manus-wa-message",
          body: {
            tenantId: "tenant-1",
            integrationId: "line-1",
            senderUserId: "david",
            phoneNumber: "972501234567",
            sendKind: "owner_send",
            sendRef: "claude_send_as:log-1",
            message: "שלום",
          },
        },
      ]);
    },
  );

  await t.step(
    "uses the Green API sender while the line is on Green API",
    async () => {
      const stub = senders([
        { status: 200, body: { success: true, messageId: "g1" } },
      ]);

      await sendQueued(
        queued,
        { ...gatewayLine, integrationType: "green_api" },
        stub.call,
      );

      assertEquals(stub.calls[0].name, "send-green-api-message");
    },
  );

  await t.step(
    "sends a group by its row id, then each file after the text",
    async () => {
      const stub = senders([
        { status: 200, body: { success: true, messageId: "m1" } },
        { status: 200, body: { success: true, messageId: "f1" } },
      ]);
      const send = {
        ...queued,
        chat_id: "120363000000000000@g.us",
        files: [
          "https://api.aios.co.il/storage/v1/object/sign/x/report.pdf?token=t",
        ],
      };

      const outcome = await sendQueued(
        send,
        { ...gatewayLine, groupId: "group-1" },
        stub.call,
      );

      assertEquals(outcome.providerMessageId, "m1,f1");
      assertEquals(stub.calls[0].body.groupId, "group-1");
      assertEquals(stub.calls[0].body.phoneNumber, undefined);
      assertEquals(stub.calls[1].name, "send-manus-wa-file");
      assertEquals(stub.calls[1].body.filename, "report.pdf");
      assertEquals(stub.calls[1].body.mimeType, "application/pdf");
    },
  );

  await t.step(
    "sends files from a Green API line through send-green-api-file",
    async () => {
      const stub = senders([
        { status: 200, body: { success: true, idMessage: "g1" } },
        { status: 200, body: { success: true, messageId: "gf1" } },
      ]);

      const outcome = await sendQueued(
        { ...queued, files: ["https://example.com/deck.pdf"] },
        { ...gatewayLine, integrationType: "green_api" },
        stub.call,
      );

      assertEquals(outcome.status, "sent");
      assertEquals(stub.calls[1].name, "send-green-api-file");
      assertEquals(stub.calls[1].body.fileUrl, "https://example.com/deck.pdf");
      assertEquals(stub.calls[1].body.sendKind, "owner_send");
    },
  );

  await t.step("refuses files on a line type with no file sender", async () => {
    const stub = senders([]);

    const outcome = await sendQueued(
      { ...queued, files: ["https://example.com/a.pdf"] },
      { ...gatewayLine, integrationType: "evolution" },
      stub.call,
    );

    assertEquals(outcome.status, "failed");
    assertEquals(stub.calls.length, 0);
  });

  await t.step("refuses a group the line's tenant does not have", async () => {
    const stub = senders([]);

    const outcome = await sendQueued(
      { ...queued, chat_id: "1203@g.us" },
      gatewayLine,
      stub.call,
    );

    assertEquals(outcome.status, "failed");
    assertEquals(stub.calls.length, 0);
  });

  await t.step(
    "reports an unconfirmed send as unknown and sends no file after it",
    async () => {
      const stub = senders([
        { status: 202, body: { success: false, delivered: "unknown" } },
      ]);

      const outcome = await sendQueued(
        { ...queued, files: ["https://example.com/a.pdf"] },
        gatewayLine,
        stub.call,
      );

      assertEquals(outcome.status, "unknown");
      assertEquals(stub.calls.length, 1);
    },
  );

  await t.step(
    "a sender that never answers leaves the send unknown",
    async () => {
      let calls = 0;
      const outcome = await sendQueued(
        { ...queued, files: ["https://files.test/a.png"] },
        gatewayLine,
        () =>
          calls++
            ? Promise.reject(new Error("timed out"))
            : Promise.resolve({ status: 200, body: { messageId: "m1" } }),
      );

      assertEquals(outcome, {
        status: "unknown",
        providerMessageId: "m1",
        error: "0 of 1 files went out, then: timed out",
      });
    },
  );

  await t.step("reports a sender error as failed with its reason", async () => {
    const stub = senders([
      { status: 500, body: { error: "Manus WA error [401]" } },
    ]);

    const outcome = await sendQueued(queued, gatewayLine, stub.call);

    assertEquals(outcome, {
      status: "failed",
      providerMessageId: null,
      error: "Manus WA error [401]",
    });
  });

  await t.step(
    "stamps approved_send with the approval that proves it",
    async () => {
      const stub = senders([{ status: 200, body: { messageId: "m1" } }]);
      await sendQueued(
        { ...queued, chat_id: "120363000000000000@g.us" },
        { ...gatewayLine, groupId: "group-1", approvalId: "approval-1" },
        stub.call,
      );
      assertEquals(
        [stub.calls[0].body.sendKind, stub.calls[0].body.sendRef],
        ["approved_send", "approval-1"],
      );
    },
  );
});
