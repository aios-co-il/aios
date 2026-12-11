// Characterization of green-api-webhook's gate and status webhooks: each
// response and every request the handler sends is pinned in a snapshot, so a
// move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  CONTACT_WID,
  GROUP,
  GROUP_JID,
  LEAD,
  SELF_WID,
  TEXT,
  message,
  run,
  statusCall,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("green-api-webhook gate", async (t) => {
  await t.step("answers CORS preflight", async () => {
    await assertSnapshot(t, await run(null, [], "OPTIONS"));
  });

  await t.step("refuses a call without an instance id", async () => {
    await assertSnapshot(
      t,
      await run({ typeWebhook: "incomingMessageReceived" }),
    );
  });

  await t.step("goes on when the health check read errors", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", CONTACT_WID, TEXT), [
        rest("GET", "tenants", new Status(500, { message: "down" })),
      ]),
    );
  });

  await t.step("drops our own message echoed as incoming", async () => {
    await assertSnapshot(
      t,
      await run(
        message("incomingMessageReceived", CONTACT_WID, TEXT, SELF_WID),
      ),
    );
  });

  await t.step("ignores other webhook types", async () => {
    await assertSnapshot(
      t,
      await run(statusCall("stateInstanceChanged", "", {})),
    );
  });
});

Deno.test("green-api-webhook outgoing status", async (t) => {
  await t.step("ignores an API send's status", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("outgoingMessageStatus", CONTACT_WID, {
          sendByApi: true,
          idMessage: "BAE5STAT01",
        }),
      ),
    );
  });

  await t.step(
    "stores a phone-typed message to an unknown contact",
    async () => {
      await assertSnapshot(
        t,
        await run(
          statusCall("outgoingMessageStatus", CONTACT_WID, {
            sendByApi: false,
            idMessage: "BAE5STAT02",
          }),
          [
            external("/getMessage/", {
              typeMessage: "extendedTextMessage",
              extendedTextMessageData: { text: "נשלח מהטלפון" },
            }),
            external("/getContactInfo/", { name: "Dana Phone" }),
          ],
        ),
      );
    },
  );

  await t.step("stores a phone-typed message in a new group", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("outgoingMessageStatus", GROUP_JID, {
          sendByApi: false,
          idMessage: "BAE5STAT03",
        }),
        [
          external("/getMessage/", {
            typeMessage: "imageMessage",
            fileMessageData: { caption: "תמונה לקבוצה" },
          }),
          external("/getGroupData/", {
            subject: "קבוצת לקוחות",
            groupInviteLink: "https://chat.whatsapp.com/INVITE",
          }),
          rest("POST", "whatsapp_groups", [{ id: GROUP }]),
        ],
      ),
    );
  });

  await t.step("skips a phone-typed message to a blocked client", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("outgoingMessageStatus", CONTACT_WID, {
          sendByApi: false,
          idMessage: "BAE5STAT04",
        }),
        [
          external("/getMessage/", null),
          rest("GET", "clients", [{ id: CLIENT }]),
          rest("GET", "blocked_contacts", [{ id: "blocked-1" }]),
        ],
      ),
    );
  });
});

Deno.test("green-api-webhook read status", async (t) => {
  await t.step("syncs a read status to a lead's messages", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("incomingMessageStatus", CONTACT_WID, { status: "read" }),
        [rest("GET", "leads", [{ id: LEAD }])],
      ),
    );
  });

  await t.step("syncs a read status to an unknown number", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("incomingMessageStatus", CONTACT_WID, { status: "read" }),
      ),
    );
  });

  await t.step("syncs a read status to a group's messages", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("incomingMessageStatus", GROUP_JID, { status: "read" }),
        [rest("GET", "whatsapp_groups", [{ id: GROUP }])],
      ),
    );
  });

  await t.step("ignores a delivered status", async () => {
    await assertSnapshot(
      t,
      await run(
        statusCall("incomingMessageStatus", CONTACT_WID, {
          status: "delivered",
        }),
      ),
    );
  });
});
